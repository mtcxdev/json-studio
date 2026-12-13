import Ajv from 'ajv';
import {parseDocument,stringify} from 'yaml';
import Papa from 'papaparse';
import {assertInput,inspect,parseJson,formatJson,compare,recordsFromCsvRows,csvRowsFromRecords,type Json,type Stats,type Change} from './json.js';

export type Mode='format'|'tree'|'compare'|'convert'|'validate';
export type Conversion='json-yaml'|'yaml-json'|'json-csv'|'csv-json';
export type Request={mode:Mode;source:string;secondary:string;indent:0|2|4;sort:boolean;conversion:Conversion};
export type Result={output?:string;format?:'json'|'yaml'|'csv'|'txt';stats?:Stats;tree?:Json;changes?:Change[];total?:number;valid?:boolean;messages?:string[]};
function safeOutput(output:string){if(output.length>2*1024*1024)throw Error('Output exceeds the 2 Mi-character limit.');return output;}
export function processRequest(request:Request):Result{
  assertInput(request.source);
  if(request.mode==='convert'&&request.conversion==='yaml-json'){
    const doc=parseDocument(request.source,{schema:'core',uniqueKeys:true,stringKeys:true});
    if(doc.errors.length||doc.warnings.length)throw Error('Invalid or unsupported YAML: '+(doc.errors[0]?.message??doc.warnings[0]?.message??'parse error'));
    const data=doc.toJS({maxAliasCount:0}) as Json;
    const stats=inspect(data);return {output:safeOutput(formatJson(data,request.indent,request.sort)),format:'json',stats};
  }
  if(request.mode==='convert'&&request.conversion==='csv-json'){
    const parsed=Papa.parse<string[]>(request.source,{header:false,skipEmptyLines:'greedy',delimiter:',',dynamicTyping:false});
    if(parsed.errors.length)throw Error('Invalid CSV: '+parsed.errors[0].message);
    const data=recordsFromCsvRows(parsed.data);return {output:safeOutput(formatJson(data,request.indent,request.sort)),format:'json',stats:inspect(data)};
  }
  const data=parseJson(request.source),stats=inspect(data);
  switch(request.mode){
    case 'format':return {output:safeOutput(formatJson(data,request.indent,request.sort)),format:'json',stats};
    case 'tree':return {tree:data,stats};
    case 'compare':{
      const right=parseJson(request.secondary);const result=compare(data,right);
      return {...result,stats};
    }
    case 'convert':{
      const output=request.conversion==='json-yaml'?stringify(data,{lineWidth:0}):Papa.unparse(csvRowsFromRecords(data),{escapeFormulae:true});
      return {output:safeOutput(output),format:request.conversion==='json-yaml'?'yaml':'csv',stats};
    }
    case 'validate':{
      if(!request.secondary.trim())return {valid:true,messages:['Valid JSON syntax.'],stats};
      const schema=parseJson(request.secondary);
      if(typeof schema!=='boolean'&&(schema===null||typeof schema!=='object'||Array.isArray(schema)))throw Error('Schema must be an object or boolean.');
      const ajv=new Ajv({allErrors:true,strict:true,ownProperties:true,validateFormats:false,logger:false});
      const validate=ajv.compile(schema);
      const valid=!!validate(data);
      return {valid,stats,messages:valid?['Data matches the schema.']:(validate.errors??[]).slice(0,100).map(e=>(e.instancePath||'/')+': '+(e.message??e.keyword))};
    }
  }
}
