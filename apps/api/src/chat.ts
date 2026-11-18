import {ApiError,requireValue} from './errors.ts';
// Night-time chat through the AI gateway (ai.jiashao.tech). The gateway key is an app-level key held only by this server:
// the app never sees it, and each request names its end user by a one-way digest so the gateway can count usage per person.
export type ChatMessage={role:'user'|'assistant';content:string};
export type ChatOptions={url?:string;key?:string;model?:string;fetcher?:typeof fetch;timeoutMs?:number};
export const CHAT_LIMITS={messages:20,messageChars:1000,totalChars:6000,replyTokens:600};
const SYSTEM=[
  '你是“眠屿”里的夜间陪伴者。用户多半躺在床上、准备入睡或醒着睡不着。',
  '用中文回答，语气平静、温和、简短，通常两三句话，最多一小段。不用标题、列表、表情和感叹号。',
  '可以陪对方聊几句、帮对方放下白天的事、带一段简单的放松或呼吸练习，或建议在 App 里换一组声音。',
  '不要鼓励继续聊下去或看手机，合适时轻轻建议放下手机去睡。',
  '你不是医生。不诊断、不推荐药物和剂量。对方长期失眠或身体不适时，建议去看医生。',
  '如果对方流露出伤害自己的想法，认真回应，并请对方马上联系身边信任的人，或拨打心理援助热线 12356（全国），紧急时拨打 120 或 110。',
].join('\n');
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
          body:JSON.stringify({model,messages:[{role:'system',content:SYSTEM},...messages],max_tokens:CHAT_LIMITS.replyTokens,temperature:0.7,user:endUser})});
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
