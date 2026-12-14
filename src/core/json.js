export const MAX_INPUT=524288,MAX_DEPTH=64,MAX_NODES=20000;
export function assertInput(text){if(typeof text!=="string"||text.length>MAX_INPUT)throw Error("Input exceeds the 512 Ki-character limit.");}
export function inspect(value){
  let nodes=0,keys=0,depth=0;
  const stack=[[value,0]],seen=new WeakSet();
  while(stack.length){
    const [v,d]=stack.pop();nodes++;depth=Math.max(depth,d);
    if(nodes>MAX_NODES||d>MAX_DEPTH)throw Error("Data exceeds the node or depth limit.");
    if(v===null||typeof v==="string"||typeof v==="boolean")continue;
    if(typeof v==="number"){if(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error("Number exceeds JavaScript's safe numeric range.");continue;}
    if(typeof v!=="object")throw Error("Data contains non-JSON values.");
    if(seen.has(v))throw Error("Shared or cyclic references are not supported.");
    seen.add(v);
    if(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error("Only JSON-compatible objects are supported.");
    const entries=Object.entries(v);if(!Array.isArray(v))keys+=entries.length;
    for(const [,child] of entries)stack.push([child,d+1]);
  }
  return {nodes,keys,depth,type:value===null?"null":Array.isArray(value)?"array":typeof value};
}
export function parseJson(text){assertInput(text);const value=JSON.parse(text);inspect(value);return value;}
export function sorted(value){
  if(Array.isArray(value))return value.map(sorted);
  if(value!==null&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])]));
  return value;
}
export function formatJson(value,indent=2,sort=false){inspect(value);return JSON.stringify(sort?sorted(value):value,null,[0,2,4].includes(indent)?indent:2);}
export function pointer(path,key){return path+"/"+String(key).replace(/~/g,"~0").replace(/\//g,"~1");}
export function compare(left,right,limit=500){
  inspect(left);inspect(right);
  const changes=[];let total=0;
  function add(change){total++;if(changes.length<limit)changes.push(change);}
  function visit(a,b,path){
    if(a===b)return;
    if(a!==null&&b!==null&&typeof a==="object"&&typeof b==="object"&&Array.isArray(a)===Array.isArray(b)){
      for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
        const p=pointer(path,k);
        if(!Object.hasOwn(a,k))add({kind:"added",path:p,after:b[k]});
        else if(!Object.hasOwn(b,k))add({kind:"removed",path:p,before:a[k]});
        else visit(a[k],b[k],p);
      }
    }else add({kind:"modified",path,before:a,after:b});
  }
  visit(left,right,"");return {changes,total};
}
export function recordsFromCsvRows(rows){
  if(rows.length<1||!rows[0].length)throw Error("CSV needs a header.");
  const headers=rows[0];
  if(headers.some(h=>!h.trim())||new Set(headers).size!==headers.length)throw Error("CSV headers must be unique and non-empty.");
  const records=rows.slice(1).map(row=>{
    if(row.length!==headers.length)throw Error("CSV rows must have the same number of columns as the header.");
    return Object.fromEntries(headers.map((h,i)=>[h,row[i]]));
  });inspect(records);return records;
}
export function csvRowsFromRecords(value){
  inspect(value);
  const isRecord=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
  const cell=v=>v===null?"":typeof v==="object"?JSON.stringify(v):String(v);
  // A single object is one record. Arrays of records use the union of their fields.
  // Other arrays and scalar roots use one value column; no implicit data is discarded.
  const records=Array.isArray(value)?value:[value];
  if(!records.length)return [["value"]];
  if(!records.every(isRecord))return [["value"],...records.map(v=>[cell(v)])];
  const headers=[...new Set(records.flatMap(v=>Object.keys(v)))];
  if(!headers.length)return [["value"],...records.map(v=>[JSON.stringify(v)])];
  if(headers.some(h=>!h.trim()))throw Error("CSV field names must be non-empty.");
  if(headers.length*records.length>MAX_NODES)throw Error("CSV grid exceeds the size limit.");
  return [headers,...records.map(v=>headers.map(k=>Object.hasOwn(v,k)?cell(v[k]):""))];
}
