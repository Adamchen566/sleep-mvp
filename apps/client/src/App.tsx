// Current interface follows the user-provided visual reference v1.2. The consent screen comes first on a new install.
import React,{useEffect,useState} from 'react';
import type {AudioEngine} from '@sleep/contracts';
import BubbleApp from './BubbleApp';
import {Consent,consentGiven} from './components/Consent';

export default function App({engine}:{engine:AudioEngine}){
  const [agreed,setAgreed]=useState<boolean|null>(null);
  useEffect(()=>{void consentGiven().then(setAgreed);},[]);
  if(agreed===null)return null;
  return agreed?<BubbleApp engine={engine}/>:<Consent onAgree={()=>setAgreed(true)}/>;
}
