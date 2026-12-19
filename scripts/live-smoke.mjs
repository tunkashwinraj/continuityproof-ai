/** Opt-in real-site integration test. Does NOT invoke Forge or act as another user.
 * Run only on a dedicated synthetic site using securely supplied environment variables.
 * It creates labeled issues and one synthetic remediation; it transitions only those records.
 */
import {makeService} from '../src/services/continuity.js';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const {CP_SITE,CP_EMAIL,CP_API_TOKEN,CP_PROJECT,CP_POLICY,CP_ISSUE_TYPE,CP_TARGET_STATUS,CP_PREREQ,CP_CONFIRM_LAB}=process.env;
if(CP_CONFIRM_LAB!=='yes'||![CP_SITE,CP_EMAIL,CP_API_TOKEN,CP_PROJECT,CP_POLICY,CP_ISSUE_TYPE,CP_TARGET_STATUS,CP_PREREQ].every(Boolean)||!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(CP_SITE))throw Error('Required environment or explicit dedicated-lab confirmation missing.');
const auth='Basic '+Buffer.from(CP_EMAIL+':'+CP_API_TOKEN).toString('base64');
const http=async (path,method='GET',body)=>{const r=await fetch(CP_SITE+path,{method,headers:{Authorization:auth,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});if(!r.ok){const e=new Error('HTTP '+r.status+' '+method+' '+path.split('?')[0]);e.status=r.status;throw e}return r.status===204?null:r.json()};
const platform={
 me:()=>http('/rest/api/3/myself').then(x=>({accountId:x.accountId,displayName:x.displayName})),
 project:async k=>{const x=await http('/rest/api/3/project/'+k+'?expand=issueTypes');return {name:x.name,key:x.key,issueTypes:x.issueTypes.map(t=>({id:String(t.id),name:t.name}))}},
 page:async id=>{const x=await http('/wiki/api/v2/pages/'+id);return {id:x.id,title:x.title,version:x.version.number}},
 permissionPage:async(id,actor)=>(await http('/wiki/rest/api/content/'+id+'/permission/check','POST',{subject:{type:'user',identifier:actor},operation:'read'})).hasPermission,
 issue:k=>http('/rest/api/3/issue/'+k+'?fields=summary,description,project,status,labels,assignee,issuetype'),
 permissionIssue:async k=>{const x=await http('/rest/api/3/mypermissions?issueKey='+k+'&permissions=BROWSE_PROJECTS,TRANSITION_ISSUES');return{browse:x.permissions.BROWSE_PROJECTS.havePermission,transition:x.permissions.TRANSITION_ISSUES.havePermission}},
 transitions:async k=>(await http('/rest/api/3/issue/'+k+'/transitions?expand=transitions.fields')).transitions.map(t=>({id:String(t.id),targetId:String(t.to.id),requiredFields:Object.entries(t.fields||{}).filter(([,f])=>f.required&&!f.hasDefaultValue).map(([k])=>k)})),
 transition:(k,id)=>http('/rest/api/3/issue/'+k+'/transitions','POST',{transition:{id}}),
 createIssue:async p=>{const x=await http('/rest/api/3/issue','POST',{fields:{project:{key:p.project},issuetype:{id:p.issueTypeId},summary:p.summary,labels:p.labels,description:{type:'doc',version:1,content:p.description.split('\n').filter(Boolean).map(text=>({type:'paragraph',content:[{type:'text',text}]}))}}});return{id:String(x.id),key:x.key}}
};
const records=new Map();const db={get:async k=>records.get(k),set:async(k,v)=>records.set(k,structuredClone(v)),claim:async(k,v)=>{if(records.has(k))return false;records.set(k,v);return true},scan:async p=>[...records].filter(([k])=>k.startsWith(p)).map(([,v])=>structuredClone(v))};
const svc=makeService(db,platform),who=await svc.actor();
const prerequisite=await platform.issue(CP_PREREQ);assert.equal(prerequisite.fields.project.key,CP_PROJECT);assert.ok(prerequisite.fields.labels.includes('continuityproof-prerequisite'));assert.notEqual(String(prerequisite.fields.status.id),CP_TARGET_STATUS,'Use a newly created, unfinished synthetic prerequisite.');
const draft=await svc.draft({title:'Vendor onboarding — API integration smoke',description:'Synthetic integration smoke, not Forge UI evidence.',projectKey:CP_PROJECT,issueTypeId:CP_ISSUE_TYPE,policyId:CP_POLICY,backupAccountId:who,requireSeparate:false,dependencyKey:CP_PREREQ,dependencyStatusId:CP_TARGET_STATUS,requiredField:'description',requiredText:'synthetic vendor',expectedStatusId:CP_TARGET_STATUS,expectedStatusName:'Done',confirmLab:true,ttlHours:24},who);
const c=await svc.approve(draft.id,draft.revision,who);
const fixture=await svc.createFixture(c.id,'api-smoke-negative',true,who);const before=await platform.issue(fixture.issueKey);
const failed=await svc.execute(c.id,fixture.id,true,who);assert.equal(failed.status,'FAIL');assert.equal(failed.results.find(x=>x.type==='DEPENDENCY_STATUS').status,'FAIL');assert.equal((await platform.issue(fixture.issueKey)).fields.status.id,before.fields.status.id);console.log('Live negative: prerequisite failure blocked transition for',fixture.issueKey);
const remediation=await svc.remediate(c.id,failed.id,'DEPENDENCY_STATUS',true,who);console.log('Live remediation:',remediation.issueKey);
const eligible=(await platform.transitions(CP_PREREQ)).filter(t=>t.targetId===CP_TARGET_STATUS&&!t.requiredFields.length);assert.equal(eligible.length,1);await platform.transition(CP_PREREQ,eligible[0].id);assert.equal((await platform.issue(CP_PREREQ)).fields.status.id,CP_TARGET_STATUS);
const f2=await svc.createFixture(c.id,'api-smoke-positive',true,who);const result=await svc.execute(c.id,f2.id,true,who);console.log('Live full test:',f2.issueKey,result.status,result.results.map(x=>`${x.type}:${x.status}`).join(' '));assert.equal(result.status,'VERIFIED');assert.equal((await platform.issue(f2.issueKey)).fields.status.id,CP_TARGET_STATUS);
const observed=await svc.get(c.id,who);assert.equal(observed.current.status,'VERIFIED');
const safeRun=run=>({mode:run.mode,status:run.status,fixtureKey:run.fixtureKey,completedAt:run.completedAt,receipt:run.receipt,actor:'same authenticated administrative lab identity (not a separate executor)',results:run.results.map(({type,status,message,expected,observed})=>({type,status,message,expected,observed}))});
const report={scope:'Real Jira and Confluence API calls via local integration adapter; deterministic service and in-memory storage, NOT Forge UI or Forge KVS execution.',project:CP_PROJECT,policy:CP_POLICY,prerequisite:CP_PREREQ,negative:safeRun(failed),remediation:remediation.issueKey,positive:safeRun(result),current:observed.current,status:'PASS'};
await writeFile(process.env.CP_RESULT_FILE||'/tmp/cp-live-smoke-result.json',JSON.stringify(report,null,2));
