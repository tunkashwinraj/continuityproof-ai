import { createHash, randomUUID } from 'node:crypto';

export const STATE = Object.freeze({
  PASS:'PASS', FAIL:'FAIL', UNKNOWN:'UNKNOWN', UNTESTED:'NOT_TESTED', STALE:'STALE', RUNNING:'RUNNING', VERIFIED:'VERIFIED'
});
export const CHECKS = Object.freeze([
  ['SOURCE_ACCESS','Policy access','Read the linked Confluence policy'],
  ['SOURCE_VERSION','Policy revision','Current version matches the approved version'],
  ['JIRA_PERMISSION','Workflow authority','Browse and transition permission on the synthetic issue'],
  ['DEPENDENCY_STATUS','Required dependency','Configured prerequisite reaches its expected status'],
  ['REQUIRED_FIELDS','Required information','Configured Jira field contains the required information'],
  ['TRANSITION_AVAILABLE','Executable transition','Required transition is exposed to the acting user'],
  ['SEPARATION_OF_DUTIES','Role separation','Execution identity meets the approved role rule'],
  ['EXECUTE_TRANSITION','Controlled execution','Authorized actor performs the transition on an app-created synthetic issue'],
  ['OUTCOME_ASSERTION','Observed outcome','Independent Jira read confirms the expected state'],
  ['FRESHNESS','Evidence currency','Evidence matches the approved revision and current sources']
]);
export class DomainError extends Error {
  constructor(message,code='INVALID_INPUT'){super(message);this.code=code;}
}
export const now=()=>new Date().toISOString();
const str=(v,name,max=160)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw new DomainError(name+' is required and must be at most '+max+' characters.');return v.trim();};
const opt=(v,max=500)=>v==null||v===''?'':str(v,'Value',max);
const digits=(v,name)=>{const s=str(String(v??''),name,30);if(!/^\d+$/.test(s))throw new DomainError(name+' must be a numeric Atlassian ID.');return s};
export const issueKey=v=>{const s=str(v,'Jira issue key',40).toUpperCase();if(!/^[A-Z][A-Z0-9_]{0,19}-\d+$/.test(s))throw new DomainError('Invalid Jira issue key.');return s};
export const projectKey=v=>{const s=str(v,'Jira lab project key',20).toUpperCase();if(!/^[A-Z][A-Z0-9_]{0,19}$/.test(s))throw new DomainError('Invalid Jira project key.');return s};
export const safeId=v=>{const s=str(v,'Identifier',100);if(!/^[A-Za-z0-9-]+$/.test(s))throw new DomainError('Invalid identifier.');return s};
export const accountId=v=>{const s=str(v,'Atlassian account ID',128);if(!/^[A-Za-z0-9:_-]+$/.test(s))throw new DomainError('Invalid account ID.');return s};
export const pageId=v=>digits(v,'Confluence page ID');
export const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
export const fingerprint=v=>createHash('sha256').update(canonical(v)).digest('hex');
export const newId=()=>randomUUID();

export function normalizeDraft(p,owner,previous=null){
  const policyId=pageId(p.policyId);
  const backup=accountId(p.backupAccountId);
  const separate=Boolean(p.requireSeparate);
  if(separate&&backup===owner)throw new DomainError('Choose a distinct backup for separation of duties, or disable that rule for a self-test.');
  const dependency=p.dependencyKey?issueKey(p.dependencyKey):'';
  const dependencyStatus=dependency?digits(p.dependencyStatusId,'Dependency expected status ID'):'';
  const requiredField=p.requiredField||'summary';
  if(!['summary','description','assignee','labels'].includes(requiredField))throw new DomainError('Unsupported required field.');
  const ttlHours=Number(p.ttlHours??24);
  if(!Number.isFinite(ttlHours)||ttlHours<1||ttlHours>168)throw new DomainError('Evidence expiry must be between 1 and 168 hours.');
  const result={
    id:previous?.id||newId(), revision:(previous?.revision||0)+1,
    title:str(p.title,'Process name',100), description:opt(p.description,1000),
    ownerAccountId:owner, backupAccountId:backup, requireSeparate:separate,
    projectKey:projectKey(p.projectKey), issueTypeId:digits(p.issueTypeId,'Issue type ID'),
    policyId, policyVersion:null,
    dependencyKey:dependency, dependencyStatusId:dependencyStatus,
    requiredField, requiredText:opt(p.requiredText,160),
    expectedStatusId:digits(p.expectedStatusId,'Expected final status ID'),
    expectedStatusName:opt(p.expectedStatusName,120),
    ttlHours, state:'DRAFT', createdAt:previous?.createdAt||now(), updatedAt:now(),
  };
  return result;
}
export function approveDraft(draft,actor,version){
  if(draft.ownerAccountId!==actor)throw new DomainError('Only the process owner may approve this contract.','FORBIDDEN');
  if(draft.state!=='DRAFT')throw new DomainError('Only a draft can be approved.');
  if(!Number.isInteger(version)||version<1)throw new DomainError('Current policy revision could not be verified.');
  const approved={...draft,state:'APPROVED',policyVersion:version,approvedAt:now(),approvedBy:actor};
  return {...approved, digest:fingerprint(approved)};
}
export function canView(contract,actor){return !!contract&&[contract.ownerAccountId,contract.backupAccountId].includes(actor);}
export function requireViewer(contract,actor){if(!canView(contract,actor))throw new DomainError('Contract not found or inaccessible.','FORBIDDEN');}
export function requireOwner(contract,actor){requireViewer(contract,actor);if(contract.ownerAccountId!==actor)throw new DomainError('Only the process owner may make this change.','FORBIDDEN');}
export function requireActor(contract,actor){requireViewer(contract,actor);if(contract.state!=='APPROVED')throw new DomainError('Approve the current contract before testing.');if(contract.backupAccountId!==actor)throw new DomainError('This test must be performed by the designated backup using their own Atlassian account.','WRONG_ACTOR');}
export function check(type,status,message,details={}){
  const def=CHECKS.find(c=>c[0]===type);
  if(!def||!Object.values(STATE).includes(status))throw new DomainError('Invalid check result');
  return {id:type,type,title:def[1],status,message,observedAt:now(),required:details.required!==false,...details};
}
export function aggregate(results){
  const req=results.filter(r=>r.required!==false);
  const known=new Set(req.map(r=>r.type));
  if(!req.length||new Set(results.map(r=>r.type)).size!==results.length||CHECKS.some(([k])=>!known.has(k)&&(k!=='DEPENDENCY_STATUS'||!results.some(r=>r.type===k&&r.required===false))))return STATE.UNTESTED;
  if(req.some(r=>r.status===STATE.FAIL))return STATE.FAIL;
  if(req.some(r=>r.status===STATE.STALE))return STATE.STALE;
  if(req.some(r=>r.status===STATE.UNKNOWN))return STATE.UNKNOWN;
  if(req.some(r=>r.status!==STATE.PASS))return STATE.UNTESTED;
  if(!req.some(r=>r.type==='EXECUTE_TRANSITION'&&r.status===STATE.PASS)||!req.some(r=>r.type==='OUTCOME_ASSERTION'&&r.status===STATE.PASS))return STATE.UNTESTED;
  return STATE.VERIFIED;
}
export function preflightReady(results){return CHECKS.slice(0,7).every(([type])=>{const r=results.filter(x=>x.type===type);return r.length===1&&(r[0].status===STATE.PASS||(type==='DEPENDENCY_STATUS'&&r[0].required===false));});}
export function fieldPresent(actual,expected=''){
  if(actual===null||actual===undefined||actual===''||(Array.isArray(actual)&&actual.length===0))return false;
  const val=typeof actual==='string'?actual:JSON.stringify(actual);
  return !!val.trim()&&(!expected||val.toLowerCase().includes(expected.toLowerCase()));
}
export function freshness(run,contract,{policyVersion,dependencyStatus,changedAt,checkedAt=new Date(),observationAllowed=true}={}){
  if(!run)return {status:STATE.UNTESTED,reason:'No completed verification.'};
  if(run.contractRevision!==contract.revision||run.contractDigest!==contract.digest)return {status:STATE.STALE,reason:'The approved contract revision changed.'};
  if(!observationAllowed||policyVersion==null)return {status:STATE.UNKNOWN,reason:'Current source information could not be read by this viewer.'};
  if(policyVersion!==contract.policyVersion)return {status:STATE.STALE,reason:'The Confluence policy revision changed.'};
  if(contract.dependencyKey&&dependencyStatus==null)return {status:STATE.UNKNOWN,reason:'Current prerequisite status could not be read by this viewer.'};
  if(contract.dependencyKey){const observed=run.results?.find(r=>r.type==='DEPENDENCY_STATUS')?.observed;const prior=observed==null?contract.dependencyStatusId:String(observed);if(dependencyStatus!==prior)return {status:STATE.STALE,reason:'The prerequisite status changed since the recorded test.'};}
  if(changedAt&&new Date(changedAt)>new Date(run.completedAt))return {status:STATE.STALE,reason:'A tracked dependency or policy changed after the run.'};
  if(checkedAt-new Date(run.completedAt)>contract.ttlHours*3600000)return {status:STATE.STALE,reason:'The evidence expired; revalidation is required.'};
  return {status:run.status,reason:'Result reflects the recorded test scope; it is not a guarantee of live production readiness.'};
}
export function safeFixture(contract,fixture,issue){
  return !!fixture&&fixture.contractId===contract.id&&fixture.contractRevision===contract.revision&&fixture.issueId===String(issue?.id)&&fixture.issueKey===issue?.key&&contract.projectKey===issue?.fields?.project?.key&&issue?.fields?.labels?.includes('continuityproof-synthetic')&&fixture.ownerAccountId===contract.ownerAccountId;
}
export function runRecord(contract,actor,fixture,results,mode){
  const completedAt=now();
  const data={id:newId(),contractId:contract.id,contractRevision:contract.revision,contractDigest:contract.digest,actorAccountId:actor,fixtureKey:fixture.issueKey,fixtureId:fixture.id,mode,completedAt,results,status:aggregate(results)};
  return {...data,receipt:fingerprint(data)};
}
export const templates=[
  {title:'Vendor onboarding',description:'Verify access to current procurement policy and controlled vendor approval.',requiredField:'description',requiredText:'synthetic vendor',requireSeparate:true,ttlHours:24},
  {title:'Employee onboarding',description:'Verify the documented onboarding procedure and an authorized synthetic request.',requiredField:'description',requiredText:'synthetic onboarding',requireSeparate:true,ttlHours:24}
];
