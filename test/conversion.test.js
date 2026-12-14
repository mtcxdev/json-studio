import test from 'node:test';
import assert from 'node:assert/strict';
import {processRequest} from '../src/core/operations.ts';
const run=(source,conversion)=>processRequest({mode:'convert',source,secondary:'',indent:2,sort:false,conversion});
test('JSON to CSV converts the default example and preserves quoted nested values',()=>{
  const result=run('{"status":"success","data":{"id":1024}}','json-csv');
  assert.equal(result.format,'csv');
  assert.deepEqual(JSON.parse(run(result.output,'csv-json').output),[{status:'success',data:'{"id":1024}'}]);
});
test('JSON to CSV converts heterogeneous records and escapes spreadsheet formulas',()=>{
  const result=run(JSON.stringify([{name:'Ada, A.',note:'=1+1'},{name:'Sam',id:2}]),'json-csv');
  assert.deepEqual(JSON.parse(run(result.output,'csv-json').output),[{name:'Ada, A.',note:"'=1+1",id:''},{name:'Sam',note:'',id:'2'}]);
});
test('JSON to CSV converts primitive arrays',()=>{
  assert.equal(run('[1,2,3]','json-csv').output,'value\r\n1\r\n2\r\n3');
});
test('invalid JSON still fails',()=>assert.throws(()=>run('{bad','json-csv')));
