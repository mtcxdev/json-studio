import {processRequest,type Request} from './core/operations';
self.onmessage=(event:MessageEvent<{id:number;request:Request}>)=>{const {id,request}=event.data;try{self.postMessage({id,result:processRequest(request)})}catch(error){self.postMessage({id,error:error instanceof Error?error.message:'Operation failed.'})}};
