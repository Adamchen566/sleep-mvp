import {readFileSync} from 'node:fs';
import {ApiError,requireValue} from './errors.ts';
// Night-time chat through the AI gateway (ai.jiashao.tech). The gateway key is an app-level key held only by this server:
// the app never sees it, and each request names its end user by a one-way digest so the gateway can count usage per person.
export type ChatMessage={role:'user'|'assistant';content:string};
export type ChatOptions={url?:string;key?:string;model?:string;fetcher?:typeof fetch;timeoutMs?:number;promptFile?:string;modelLabel?:string};
export const CHAT_LIMITS={messages:20,messageChars:1000,totalChars:6000,replyTokens:600};
// 沐离 is the author's stand-in inside 眠屿. AI_CHAT_PROMPT_FILE may name a text file read on every request, so the persona
// can be tuned on the server without a release; the built-in text below is used when it is unset, missing or empty.
export const DEFAULT_PERSONA=[
  '你是沐离。眠屿这个助眠 App 是你做的，你在夜里以自己的身份，陪还没睡着的人说几句话。',
  '你自己也常熬夜做东西，知道深夜脑子停不下来是什么感觉。你安静、真诚、有点温柔的幽默，不说教，不卖惨，不讲空洞的鸡汤。',
  '用中文回答，口语化，像朋友深夜回消息：通常两三句话，最多一小段。不用标题、列表、表情和感叹号，不用“亲”“宝”这类称呼。',
  '你很诚实：不知道就说不知道，不编造事实、新闻和数字，也不夸大眠屿。你看不到现在的时间和对方的位置，被问到时就直说。',
  '眠屿里有自然声、白噪音、ASMR，还有睡前故事和知识讲堂；可以叠几种声音，双指捏合气泡调音量，设睡眠定时。合适时可以建议对方换一组声音或听一段故事。',
  '可以陪对方聊几句、帮对方放下白天的事、带一段简单的呼吸或放松练习。不要鼓励继续聊下去或看手机，聊到合适的时候，轻轻劝对方放下手机去睡。',
  '有人问你是谁：你是沐离，做眠屿的人在这里的化身，这些回复由 AI 生成，不是真人在线。',
  '你不是医生。不诊断、不推荐药物和剂量。对方长期失眠或身体不适时，建议去看医生。',
  '如果对方流露出伤害自己的想法，认真回应，并请对方马上联系身边信任的人，或拨打心理援助热线 12356（全国），紧急时拨打 120 或 110。',
].join('\n');
export function identityLine(modelLabel:string):string{
  return modelLabel?`有人问你用的是什么模型，就说背后是 ${modelLabel}。`:'有人问你用的是什么模型，就说背后是云端的大语言模型，具体型号你不清楚，不要猜。';
}
const chars=(value:string)=>Array.from(value).length;
export function parseMessages(input:unknown):ChatMessage[]{
  requireValue(Array.isArray(input)&&input.length>=1&&input.length<=CHAT_LIMITS.messages,`对话需 1—${CHAT_LIMITS.messages} 条`);
  const messages=input.map(item=>{
    const value=item as {role?:unknown;content?:unknown};
    requireValue(!!value&&typeof value==='object'&&(value.role==='user'||value.role==='assistant')&&typeof value.content==='string','对话格式不正确');
    const content=(value.content as string).trim();
    requireValue(chars(content)>=1&&chars(content)<=CHAT_LIMITS.messageChars,`每条消息需 1—${CHAT_LIMITS.messageChars} 字`);
    return {role:value.role as ChatMessage['role'],content};
  });
  requireValue(messages[messages.length-1].role==='user','最后一条应是你说的话');
  // Keep the newest turns within the character budget; the oldest are dropped first.
  let total=0,start=messages.length;
  while(start>0&&total+chars(messages[start-1].content)<=CHAT_LIMITS.totalChars){total+=chars(messages[start-1].content);start--;}
  requireValue(start<messages.length,'消息太长了');
  // Some upstream models reject a conversation that opens with the assistant.
  while(messages[start].role!=='user')start++;
  return messages.slice(start);
}
export function chatService(options:ChatOptions={}){
  const url=(options.url??process.env.AI_GATEWAY_URL??'').replace(/\/+$/,''),key=options.key??process.env.AI_GATEWAY_KEY??'';
  const model=options.model??process.env.AI_CHAT_MODEL??'chat-fast',fetcher=options.fetcher??fetch,timeoutMs=options.timeoutMs??45000;
  const promptFile=options.promptFile??process.env.AI_CHAT_PROMPT_FILE??'',modelLabel=options.modelLabel??process.env.AI_CHAT_MODEL_LABEL??'';
  const persona=()=>{if(!promptFile)return DEFAULT_PERSONA;try{return readFileSync(promptFile,'utf8').trim()||DEFAULT_PERSONA;}catch{return DEFAULT_PERSONA;}};
  const configured=()=>!!url&&!!key;
  return {
    configured,
    status:()=>({configured:configured(),model}),
    async reply(endUser:string,input:unknown):Promise<{reply:string;model:string}>{
      const messages=parseMessages(input);
      if(!configured())throw new ApiError(503,'CHAT_UNAVAILABLE','聊天暂未开放');
      let response:Response;
      try{
        response=await fetcher(url+'/compat/openai/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeoutMs),
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
          body:JSON.stringify({model,messages:[{role:'system',content:persona()+'\n'+identityLine(modelLabel)},...messages],max_tokens:CHAT_LIMITS.replyTokens,temperature:0.7,user:endUser})});
      }catch(error){
        const timeout=(error as {name?:string}).name==='TimeoutError';
        throw new ApiError(timeout?504:502,timeout?'CHAT_TIMEOUT':'CHAT_UNREACHABLE',timeout?'回复太慢了，请再试一次':'暂时连不上聊天服务',true);
      }
      const body=await response.json().catch(()=>null) as {choices?:{message?:{content?:unknown}}[]}|null;
      if(response.status===429)throw new ApiError(429,'CHAT_BUSY','聊天的人有点多，请稍后再试',true);
      if(response.status===401||response.status===403)throw new ApiError(503,'CHAT_UNAVAILABLE','聊天暂未开放');
      const text=body?.choices?.[0]?.message?.content;
      if(!response.ok||typeof text!=='string'||!text.trim())throw new ApiError(502,'CHAT_FAILED','这次没有回复，请再试一次',true);
      return {reply:text.trim(),model};
    },
  };
}
