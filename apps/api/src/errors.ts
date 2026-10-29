export class ApiError extends Error{
  status:number;code:string;retryable:boolean;details:unknown;
  constructor(status:number,code:string,message:string,retryable=false,details?:unknown){super(message);this.status=status;this.code=code;this.retryable=retryable;this.details=details;}
}
export function requireValue(condition:unknown,message:string):asserts condition{if(!condition)throw new ApiError(422,'INVALID_INPUT',message);}
export function text(value:unknown,min:number,max:number,label:string):string{requireValue(typeof value==='string'&&Array.from(value).length>=min&&Array.from(value).length<=max,`${label}需${min}—${max}字`);return value;}
export function record(value:unknown):Record<string,unknown>{requireValue(!!value&&typeof value==='object'&&!Array.isArray(value),'输入格式不正确');return value as Record<string,unknown>;}
