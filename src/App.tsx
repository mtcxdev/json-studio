import {useEffect,useRef,useState} from 'react';
import {Braces, Github, Heart, Sun, Moon, Code2, ArrowUpRight, LockKeyhole, AlignLeft, ListTree, GitCompare, ArrowLeftRight, ShieldCheck, Upload, Trash2, Copy, Download, ChevronDown, ChevronRight} from 'lucide-react';
import '@fontsource-variable/roboto-condensed';
import {MAX_INPUT,pointer,type Json,type Change} from './core/json.js';
import type {Mode,Conversion,Request,Result} from './core/operations';
const sample=JSON.stringify({status:"success",data:{id:1024,active:true,tags:["api","webhook"]}},null,2);
const sampleB=JSON.stringify({status:"success",data:{id:1025,active:true,tags:["api","events"],verified:true}},null,2);
const schemaSample=JSON.stringify({type:"object",required:["status","data"],properties:{status:{type:"string"},data:{type:"object"}}},null,2);
const tabs:[Mode,string][]=[['format','Formatter'],['tree','Tree view'],['compare','Compare'],['convert','Convert'],['validate','Validate']];
const toolIcons={format:AlignLeft,tree:ListTree,compare:GitCompare,convert:ArrowLeftRight,validate:ShieldCheck};
const conversions:[Conversion,string][]=[['json-yaml','JSON → YAML'],['yaml-json','YAML → JSON'],['json-csv','JSON → CSV'],['csv-json','CSV → JSON']];
function pref(key:string,fallback:string){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function savePref(key:string,value:string){try{localStorage.setItem(key,value)}catch{/* optional */}}
const brief=(value:Json|undefined)=>{const text=value===undefined?'—':JSON.stringify(value);return text.length>180?text.slice(0,177)+'…':text};
function Tree({value,name,path,copy,depth=0}:{value:Json;name:string;path:string;copy:(v:string)=>void;depth?:number}){
  const [open,setOpen]=useState(depth===0),[limit,setLimit]=useState(50);
  const branch=value!==null&&typeof value==='object';
  const entries=branch?Object.entries(value):[];
  return <div className="tree-node"><div className="tree-line">
    {branch?<button className="twisty" aria-label={(open?'Collapse ':'Expand ')+name} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?<ChevronDown size={13}/>:<ChevronRight size={13}/>}</button>:<span className="twisty-spacer"/>}
    <span className="tree-key">{name}</span><span className={branch?'muted':'tree-value'}>{branch?(Array.isArray(value)?'Array':'Object')+' ('+entries.length+')':brief(value)}</span>
    <button className="tiny path" title="Copy JSON Pointer" onClick={()=>copy(path)}>Path</button>
  </div>{branch&&open&&<div className="children">{entries.slice(0,limit).map(([k,v])=><Tree key={k} name={k} value={v} path={pointer(path,k)} depth={depth+1} copy={copy}/>)}{entries.length>limit&&<button className="tiny" onClick={()=>setLimit(n=>n+50)}>Show 50 more</button>}</div>}</div>;
}
function Diff({changes,total}:{changes:Change[];total:number}){
  return <div className="diff"><p className="summary">{total===0?'No structural differences.':total+' change'+(total===1?'':'s')+(total>changes.length?' · showing first '+changes.length:'')}</p>{changes.map((c,i)=><article className={'change '+c.kind} key={i}><div className="change-head"><strong>{c.kind}</strong><code>{c.path||'(root)'}</code></div>{c.kind!=='added'&&<pre className="old">{brief(c.before)}</pre>}{c.kind!=='removed'&&<pre className="new">{brief(c.after)}</pre>}</article>)}</div>;
}
export default function App(){
  const [mode,setMode]=useState<Mode>('format'),[source,setSource]=useState(sample),[comparison,setComparison]=useState(sampleB),[schema,setSchema]=useState('');
  const [indent,setIndent]=useState<0|2|4>(()=>pref('jsonstudio.indent','2')==='4'?4:2),[sort,setSort]=useState(false),[minify,setMinify]=useState(false);
  const [conversion,setConversion]=useState<Conversion>('json-yaml');
  const [theme,setTheme]=useState(()=>pref('jsonstudio.theme','dark')==='dark'?'dark':'light');
  const [result,setResult]=useState<Result|null>(null),[error,setError]=useState(''),[pending,setPending]=useState(false),[notice,setNotice]=useState('');
  const fileRef=useRef<HTMLInputElement>(null),secondaryFile=useRef<HTMLInputElement>(null),serial=useRef(0);
  const secondary=mode==='compare'?comparison:mode==='validate'?schema:'';
  const request:Request={mode,source,secondary,indent:mode==='format'&&minify?0:indent,sort,conversion};
  useEffect(()=>{document.documentElement.dataset.theme=theme;savePref('jsonstudio.theme',theme)},[theme]);
  useEffect(()=>savePref('jsonstudio.indent',String(indent)),[indent]);
  useEffect(()=>{
    const id=++serial.current;setResult(null);setError('');setNotice('');setPending(true);
    let worker:Worker|undefined;let deadline:number|undefined;
    const debounce=window.setTimeout(()=>{
      try{
        worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});
        const finish=(message?:string,data?:Result)=>{if(id!==serial.current)return;clearTimeout(deadline);worker?.terminate();setPending(false);setError(message??'');setResult(data??null)};
        worker.onmessage=event=>{if(event.data.id===id)finish(event.data.error,event.data.result)};
        worker.onerror=()=>finish('Processing worker failed.');
        deadline=window.setTimeout(()=>finish('Operation exceeded the 5-second limit. Try smaller input or a simpler schema.'),5000);
        worker.postMessage({id,request});
      }catch{setPending(false);setError('Unable to start the processing worker.');}
    },180);
    return ()=>{clearTimeout(debounce);clearTimeout(deadline);worker?.terminate()};
  },[mode,source,secondary,indent,sort,minify,conversion]);
  async function copy(value:string){try{await navigator.clipboard.writeText(value);setNotice('Copied to clipboard.')}catch{setNotice('Clipboard unavailable. Select and copy the text manually.')}}
  function download(value:string,extension:string){
    const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='json-studio.'+extension;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  async function importFile(file:File|undefined,set:(value:string)=>void){
    if(!file)return;if(file.size>MAX_INPUT*4){setNotice('File is too large.');return;}
    try{const text=await file.text();if(text.length>MAX_INPUT){setNotice('File exceeds the input limit.');return;}set(text);}catch{setNotice('Unable to read file.')}
  }
  function selectMode(next:Mode){setMode(next);}
  const sourceLabel=mode==='convert'&&conversion==='yaml-json'?'YAML input':mode==='convert'&&conversion==='csv-json'?'CSV input':'JSON input';
  const output=result?.output;
  return <div className="shell">
    <header><a className="brand" href="./"><Braces className="brand-mark" size={22}/> JSON Studio</a><div className="header-actions"><a className="button related-tool" href="https://display-code.pages.dev/" target="_blank" rel="noopener noreferrer"><Code2/> Display Code <ArrowUpRight size={13}/></a><button className="icon-button" title={theme==='dark'?'Light mode':'Dark mode'} aria-label={theme==='dark'?'Light mode':'Dark mode'} onClick={()=>setTheme(v=>v==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>}</button><a className="icon-button" href="https://github.com/mtcxdev/json-studio" target="_blank" rel="noopener noreferrer" title="GitHub repository" aria-label="GitHub repository"><Github/></a><a className="button sponsor" href="https://github.com/sponsors/mtcxdev" target="_blank" rel="noopener noreferrer"><Heart/> Sponsor <ArrowUpRight size={13}/></a></div></header>
    <main><div className="intro"><div><div className="eyebrow"><span className="spark"/> DEVELOPER TOOLKIT</div><h1>Make sense of your data.</h1><p className="muted">Format, inspect and transform JSON in your browser.</p></div><div className="local"><LockKeyhole size={14}/> Private by design</div></div>
    <nav className="tabs" aria-label="Tools">{tabs.map(([id,label])=>{const Icon=toolIcons[id];return <button key={id} aria-current={mode===id?'page':undefined} onClick={()=>selectMode(id)}><Icon/> {label}</button>})}</nav>
    <section className="toolbar" aria-label="Tool settings">
      {mode==='format'&&<><label>Indent <select value={indent} onChange={e=>setIndent(Number(e.target.value) as 2|4)} disabled={minify}><option value={2}>2 spaces</option><option value={4}>4 spaces</option></select></label><label><input type="checkbox" checked={minify} onChange={e=>setMinify(e.target.checked)}/> Minify</label><label><input type="checkbox" checked={sort} onChange={e=>setSort(e.target.checked)}/> Sort keys</label></>}
      {mode==='convert'&&<><label>Direction <select value={conversion} onChange={e=>setConversion(e.target.value as Conversion)}>{conversions.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><span className="muted small">CSV values are strings; nested values export as JSON text.</span></>}
      {mode==='tree'&&<span className="muted small">Expand nested data and copy JSON Pointer paths.</span>}
      {mode==='compare'&&<span className="muted small">Objects are compared by key; arrays by index.</span>}
      {mode==='validate'&&<><span className="muted small">Optional local JSON Schema (draft-07; no remote refs or format checks).</span><button className="tiny" onClick={()=>setSchema(schemaSample)}>Example schema</button></>}
    </section>
    <div className="workspace"><section className="panel"><div className="heading"><h2>{mode==='compare'?'Before':sourceLabel}</h2><div className="actions"><input ref={fileRef} type="file" hidden accept=".json,.yaml,.yml,.csv,.txt" onChange={e=>{void importFile(e.target.files?.[0],setSource);e.target.value=''}}/><button className="tiny" onClick={()=>fileRef.current?.click()} title="Import file"><Upload/> Import</button><button className="tiny" onClick={()=>setSource('')} title="Clear editor"><Trash2/> Clear</button></div></div>
      <textarea aria-label={sourceLabel} spellCheck={false} maxLength={MAX_INPUT} value={source} onChange={e=>setSource(e.target.value)}/>
      <div className="meta"><span>{new TextEncoder().encode(source).length.toLocaleString()} bytes</span><span>{source.split('\n').length.toLocaleString()} lines</span><button className="tiny" onClick={()=>setSource(sample)}>Example</button></div>
    </section><section className="panel"><div className="heading"><h2>{mode==='compare'?'After':mode==='validate'?'JSON Schema (optional)':mode==='tree'?'Data tree':'Output'}</h2><div className="actions">
      {(mode==='compare'||mode==='validate')?<><input ref={secondaryFile} type="file" hidden accept=".json,.txt" onChange={e=>{void importFile(e.target.files?.[0],mode==='compare'?setComparison:setSchema);e.target.value=''}}/><button className="tiny" onClick={()=>secondaryFile.current?.click()} title="Import file"><Upload/> Import</button><button className="tiny" onClick={()=>mode==='compare'?setComparison(''):setSchema('')} title="Clear editor"><Trash2/> Clear</button></>:output!==undefined?<><button className="tiny" onClick={()=>copy(output)} title="Copy output"><Copy/> Copy</button><button className="tiny" onClick={()=>download(output,result?.format??'txt')} title="Download output"><Download/> Export</button></>:null}
      </div></div>
      {mode==='compare'||mode==='validate'?<textarea aria-label={mode==='compare'?'After JSON':'JSON Schema'} spellCheck={false} maxLength={MAX_INPUT} value={secondary} onChange={e=>mode==='compare'?setComparison(e.target.value):setSchema(e.target.value)} placeholder={mode==='validate'?'Leave empty for syntax-only validation':''}/>:mode==='tree'?<div className="tree-box">{result&&'tree' in result?<Tree key={source} value={result.tree!} name="$" path="" copy={copy}/>:<p className="empty">{pending?'Processing…':'Enter valid JSON to inspect.'}</p>}</div>:<textarea aria-label="Output" spellCheck={false} readOnly value={output??''} placeholder={pending?'Processing…':'Output appears here'}/>}
      <div className="meta"><span>{pending?'Processing…':error?'Input or operation error':result?.stats?result.stats.type.toUpperCase():'Ready'}</span>{mode==='compare'&&<button className="tiny" onClick={()=>setComparison(sampleB)}>Example</button>}</div>
    </section></div>
    <div className="statusbar" aria-live="polite"><span className={error||result?.valid===false?'bad':result&&!pending?'good':'muted'}>{pending?'Processing…':error?'Operation failed':result?.valid===false?'Schema validation failed':result?.valid===true?'Validation passed':result?'Ready':'Waiting'}</span>{result?.stats&&<span className="muted">{result.stats.nodes.toLocaleString()} nodes · {result.stats.keys.toLocaleString()} keys · depth {result.stats.depth}</span>}<span className="muted">{notice}</span></div>
    {error&&<section className="panel result-panel bad" role="alert">{error}</section>}
    {mode==='compare'&&result?.changes&&<section className="panel result-panel"><div className="heading"><h2>Structural differences</h2><button className="tiny" onClick={()=>download(JSON.stringify({total:result.total,changes:result.changes},null,2),'json')}>Export shown changes</button></div><Diff changes={result.changes} total={result.total??0}/></section>}
    {mode==='validate'&&result?.messages&&<section className="panel result-panel"><h2>{result.valid?'Validation passed':'Validation errors'}</h2><ul className="messages">{result.messages.map((m,i)=><li key={i}>{m}</li>)}</ul></section>}
    <p className="limits muted small">Local processing · 512 Ki-character input limit · standard JavaScript number precision · no data persistence.</p>
    </main><footer><span>JSON Studio · MIT license</span><span>No uploads. No accounts. No tracking.</span><a href="https://github.com/sponsors/mtcxdev" target="_blank" rel="noopener noreferrer">Support development <ArrowUpRight size={12}/></a></footer>
  </div>;
}
