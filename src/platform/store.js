import { kvs, WhereConditions } from '@forge/kvs';
export const store={
  get: key=>kvs.get(key),
  set:(key,value)=>kvs.set(key,value),
  async claim(key,value){try{await kvs.set(key,value,{keyPolicy:'FAIL_IF_EXISTS'});return true;}catch(e){if(await kvs.get(key))return false;throw e;}},
  async scan(prefix,max=200){
    const values=[];let cursor;
    do{
      let q=kvs.query().where('key',WhereConditions.beginsWith(prefix)).limit(Math.min(50,max-values.length));
      if(cursor)q=q.cursor(cursor);
      const page=await q.getMany();
      values.push(...page.results.map(x=>x.value));cursor=page.nextCursor;
    }while(cursor&&values.length<max);
    return values;
  }
};
