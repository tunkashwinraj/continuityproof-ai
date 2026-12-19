import {STATE,CHECKS,DomainError,normalizeDraft,approveDraft,requireViewer,requireOwner,requireActor,canView,safeId,issueKey,pageId,projectKey,check,preflightReady,safeFixture,fieldPresent,runRecord,freshness,fingerprint,now,newId} from '../domain/engine.js';

const unknown=(type,op,e,ref)=>check(type,STATE.UNKNOWN,op+' could not be verified'+(e?.status?' (HTTP '+e.status+')':'')+'. Check permissions, configuration or availability.',{ref});
const result=(type,yes,pass,fail,details={})=>check(type,yes===true?STATE.PASS:yes===false?STATE.FAIL:STATE.UNKNOWN,yes===true?pass:yes===false?fail:'No definitive platform result.',details);
const blocked=(type,msg)=>check(type,STATE.UNTESTED,msg);
const key=(kind,id)=>kind+':'+safeId(id);
const labMarker='continuityproof-synthetic';
const allowedLabName=name=>/lab|sandbox|test|demo/i.test(name||'');

export function makeService(db,platform){
  async function actor(){return (await platform.me()).accountId;}
  async function contract(id,who){const c=await db.get(key('contract',id));requireViewer(c,who);return c;}
  async function fixture(id,c){const f=await db.get(key('fixture',id));if(!f||f.contractId!==c.id||f.contractRevision!==c.revision)throw new DomainError('Choose a synthetic fixture for the current contract revision.','FIXTURE_SCOPE');return f;}
  async function history(id,who){await contract(id,who);return (await db.scan('run:'+safeId(id)+':',200)).sort((a,b)=>b.completedAt.localeCompare(a.completedAt));}
  async function latest(c){const runs=await db.scan('run:'+safeId(c.id)+':',200);return runs.sort((a,b)=>b.completedAt.localeCompare(a.completedAt))[0]||null;}
  async function saveRun(c,who,f,rows,mode){
    // A changed contract cannot receive current verified evidence.
    const current=await db.get(key('contract',c.id));
    if(!current||current.digest!==c.digest||current.revision!==c.revision){
      const i=rows.findIndex(x=>x.type==='FRESHNESS');
      const stale=check('FRESHNESS',STATE.STALE,'The contract changed before the run completed.');
      if(i>=0)rows[i]=stale;else rows.push(stale);
    }
    const run=runRecord(c,who,f,rows,mode);
    await db.set('run:'+c.id+':'+run.id,run);
    return run;
  }
  async function verifyFresh(c,last){
    if(!last)return {status:STATE.UNTESTED,reason:'No evidence recorded.'};
    if(last.contractRevision!==c.revision||last.contractDigest!==c.digest)return {status:STATE.STALE,reason:'Current contract version differs from recorded evidence.'};
    let p,dep,known=true;
    try{p=await platform.page(c.policyId);if(c.dependencyKey)dep=await platform.issue(c.dependencyKey);}catch{known=false;}
    const changes=[await db.get('change:page:'+c.policyId)];
    if(c.dependencyKey)changes.push(await db.get('change:issue:'+c.dependencyKey));
    const changedAt=changes.filter(Boolean).map(x=>x.changedAt).sort().at(-1);
    const f=freshness(last,c,{policyVersion:p?.version,dependencyStatus:dep?.fields?.status?.id?String(dep.fields.status.id):null,changedAt,observationAllowed:known});
    // Re-read test record at view time: an unreadable or changed synthetic record cannot support current verification.
    if(f.status===STATE.VERIFIED){
      try{const r=await platform.issue(last.fixtureKey);if(String(r.fields.status.id)!==c.expectedStatusId)return {status:STATE.STALE,reason:'Synthetic test record has changed since verification.'};}catch{return {status:STATE.UNKNOWN,reason:'Current test record is inaccessible.'};}
    }
    return f;
  }
  async function performPreflight(c,who,f){
    requireActor(c,who);
    const rows=[];
    const cRef={product:'Confluence',id:c.policyId};
    let policy=null,issue=null,transition=null;
    try{
      const pass=await platform.permissionPage(c.policyId,who);
      rows.push(result('SOURCE_ACCESS',pass,'Confluence confirmed read authority for the acting employee.','Confluence denied the acting employee read authority.',{ref:cRef,expected:'Read permission',observed:pass}));
    }catch(e){rows.push(unknown('SOURCE_ACCESS','Document permission',e,cRef));}
    try{
      policy=await platform.page(c.policyId);
      rows.push(check('SOURCE_VERSION',Number.isInteger(policy.version)?policy.version===c.policyVersion?STATE.PASS:STATE.STALE:STATE.UNKNOWN,policy.version===c.policyVersion?'The approved policy version is current.':'Policy revision differs or could not be established.',{ref:cRef,expected:c.policyVersion,observed:policy.version??null}));
    }catch(e){rows.push(unknown('SOURCE_VERSION','Policy revision',e,cRef));}
    const jRef={product:'Jira',key:f.issueKey};
    try{issue=await platform.issue(f.issueKey);if(!safeFixture(c,f,issue))throw new DomainError('Test record does not match the approved lab scope.','FIXTURE_SCOPE');}
    catch{issue=null;}
    try{
      const p=await platform.permissionIssue(f.issueKey);
      const yes=p.browse===false||p.transition===false?false:p.browse===true&&p.transition===true?true:null;
      rows.push(result('JIRA_PERMISSION',yes,'Jira confirmed Browse Projects and Transition Issues.','Jira reports that a required permission is denied.',{ref:jRef,expected:'Browse + Transition',observed:p}));
    }catch(e){rows.push(unknown('JIRA_PERMISSION','Jira permission check',e,jRef));}
    if(c.dependencyKey){
      const depRef={product:'Jira',key:c.dependencyKey};
      try{const dep=await platform.issue(c.dependencyKey);const status=dep.fields?.status?.id;rows.push(result('DEPENDENCY_STATUS',status==null?null:String(status)===c.dependencyStatusId,'The prerequisite has its required status.','The prerequisite has not reached its required status.',{ref:depRef,expected:c.dependencyStatusId,observed:status?String(status):null}));}catch(e){rows.push(unknown('DEPENDENCY_STATUS','Prerequisite',e,depRef));}
    }else rows.push(check('DEPENDENCY_STATUS',STATE.UNTESTED,'No prerequisite configured.',{required:false}));
    rows.push(issue?result('REQUIRED_FIELDS',fieldPresent(issue.fields?.[c.requiredField],c.requiredText),'The configured field is present and meets the rule.','The required field is absent or does not match.',{ref:jRef,expected:c.requiredField+(c.requiredText?' contains approved text':''),observed:fieldPresent(issue.fields?.[c.requiredField],c.requiredText)}):unknown('REQUIRED_FIELDS','Synthetic issue scope or field read',null,jRef));
    if(issue){
      try{
        const transitions=await platform.transitions(f.issueKey);
        const matches=transitions.filter(x=>x.targetId===c.expectedStatusId&&x.requiredFields.length===0);
        transition=matches.length===1?matches[0]:null;
        rows.push(result('TRANSITION_AVAILABLE',matches.length===1?true:matches.length===0?false:null,'Exactly one executable transition to the approved target is available.','No eligible transition to the approved target is available to this actor.',{ref:jRef,expected:c.expectedStatusId,observed:matches.map(x=>x.id),...(matches.length>1?{message:'Multiple eligible transitions. Choose a workflow with one unambiguous target.'}:{})}));
      }catch(e){rows.push(unknown('TRANSITION_AVAILABLE','Available transitions',e,jRef));}
    }else rows.push(unknown('TRANSITION_AVAILABLE','Synthetic issue scope',null,jRef));
    rows.push(result('SEPARATION_OF_DUTIES',who===c.backupAccountId&&(!c.requireSeparate||who!==c.approvedBy),c.requireSeparate?'Executor is distinct from the approving process owner.':'Execution is scoped to the designated actor (self-test permitted).','The executor does not match the approved separation rule.',{expected:c.requireSeparate?'Actor differs from owner':'Named actor',observed:who===c.backupAccountId}));
    rows.push(blocked('EXECUTE_TRANSITION','No workflow mutation has been performed.'),blocked('OUTCOME_ASSERTION','No post-execution state has been observed.'),blocked('FRESHNESS','Full execution must occur before evidence can be current.'));
    return {rows,transition,issue,policy};
  }
  async function list(who){const contracts=(await db.scan('contract:',200)).filter(c=>canView(c,who));return Promise.all(contracts.map(async c=>{const run=await latest(c);return {contract:c,latest:run?{id:run.id,status:run.status,completedAt:run.completedAt,mode:run.mode,contractRevision:run.contractRevision}:null,current:await verifyFresh(c,run)}}));}

  return {
    actor,history,list,
    async bootstrap(){
      const me=await platform.me();
      return {me,templates:undefined,items:await list(me.accountId)};
    },
    async get(id,who){const c=await contract(id,who),run=await latest(c);return {contract:c,latest:run,current:await verifyFresh(c,run),fixtures:(await db.scan('fixture:',200)).filter(f=>f.contractId===c.id&&f.contractRevision===c.revision),runs:await history(id,who),remediations:(await db.scan('remediation:'+c.id+':',100)).filter(x=>x.issueKey)};},
    async draft(p,who){
      const existing=p.id?await contract(p.id,who):null;
      if(existing)requireOwner(existing,who);
      if(existing&&Number(p.baseRevision)!==existing.revision)throw new DomainError('Open the latest contract before editing.','REVISION_CONFLICT');
      const d=normalizeDraft(p,who,existing);
      const project=await platform.project(d.projectKey);
      if(!allowedLabName(project.name)&&!/^CP(LAB|TEST)/.test(project.key))throw new DomainError('Select a clearly designated lab/test project. Only synthetic test records will be created.');
      if(!project.issueTypes.some(x=>x.id===d.issueTypeId))throw new DomainError('The selected issue type is not available in this lab project.');
      if(p.confirmLab!==true)throw new DomainError('Confirm that this is a dedicated non-production test project.');
      await platform.page(d.policyId); // creator must see the policy
      await db.set(key('contract',d.id),d);
      await db.set('revision:'+d.id+':'+d.revision,d);
      return d;
    },
    async approve(id,revision,who){
      const c=await contract(id,who);requireOwner(c,who);
      if(c.revision!==Number(revision))throw new DomainError('Contract revision changed. Reload before approving.');
      const p=await platform.page(c.policyId);
      const a=approveDraft(c,who,p.version);
      await db.set(key('contract',id),a);await db.set('revision:'+a.id+':'+a.revision,a);
      return a;
    },
    async createFixture(id,requestId,confirm,who){
      const c=await contract(id,who);requireViewer(c,who);
      if(c.state!=='APPROVED'||confirm!==true)throw new DomainError('Approve contract and confirm creation of a synthetic lab issue.');
      const op='fixtureop:'+c.id+':'+safeId(requestId);
      if(!await db.claim(op,{state:'STARTED',at:now()}))throw new DomainError('This fixture request is already recorded. Refresh, do not blindly retry.','DUPLICATE');
      const p=await platform.project(c.projectKey);
      if(!allowedLabName(p.name)&&!/^CP(LAB|TEST)/.test(p.key))throw new DomainError('Lab project designation no longer valid.');
      const desc='SYNTHETIC CONTINUITYPROOF LAB RECORD — no real transaction.\nProcess: '+c.title+'\nContract: '+c.id+' revision '+c.revision+'\n'+(c.requiredText?'Synthetic exercise inputs: '+c.requiredText:'Synthetic exercise inputs only.');
      const created=await platform.createIssue({project:c.projectKey,issueTypeId:c.issueTypeId,summary:'[CP LAB] '+c.title,description:desc,labels:[labMarker,'cp-lab-'+c.id.slice(0,8)]});
      const f={id:newId(),contractId:c.id,contractRevision:c.revision,ownerAccountId:c.ownerAccountId,createdBy:who,issueId:created.id,issueKey:created.key,createdAt:now()};
      await db.set(key('fixture',f.id),f);await db.set(op,{state:'DONE',fixtureId:f.id});
      return f;
    },
    async preflight(id,fixtureId,who){const c=await contract(id,who);const f=await fixture(fixtureId,c);const {rows}=await performPreflight(c,who,f);return saveRun(c,who,f,rows,'PREFLIGHT');},
    async execute(id,fixtureId,confirm,who){
      const c=await contract(id,who);requireActor(c,who);
      if(confirm!==true)throw new DomainError('Explicitly confirm the synthetic workflow transition.');
      const f=await fixture(fixtureId,c);
      const a=await performPreflight(c,who,f);
      if(!preflightReady(a.rows)||!a.transition||!a.issue)return saveRun(c,who,f,a.rows,'EXECUTION_BLOCKED');
      if(String(a.issue.fields.status.id)===c.expectedStatusId)throw new DomainError('Issue is already at the target. Use a fresh synthetic fixture; no action is proven.','ALREADY_TARGET');
      // A fixture can be used for one actual write. A timeout or partial effect requires manual reconciliation.
      const lock='execution:'+f.id;
      if(!await db.claim(lock,{state:'STARTED',at:now(),actor:who}))throw new DomainError('An execution attempt already exists for this fixture. Inspect the issue and create a fresh test record; never replay an uncertain mutation.','DUPLICATE');
      const current=await db.get(key('contract',id));
      if(current?.digest!==c.digest)throw new DomainError('Contract changed before execution. Use a new fixture.');
      const replace=(type,row)=>{a.rows[a.rows.findIndex(r=>r.type===type)]=row};
      const ref={product:'Jira',key:f.issueKey};
      try{
        await platform.transition(f.issueKey,a.transition.id);
        replace('EXECUTE_TRANSITION',check('EXECUTE_TRANSITION',STATE.PASS,'Jira accepted the transition under the designated actor.',{ref,expected:a.transition.id,observed:a.transition.id}));
      }catch(e){replace('EXECUTE_TRANSITION',unknown('EXECUTE_TRANSITION','Workflow execution; inspect the issue before any new attempt',e,ref));}
      try{
        const observed=await platform.issue(f.issueKey);
        const status=String(observed?.fields?.status?.id||'');
        const same= safeFixture(c,f,observed);
        replace('OUTCOME_ASSERTION',result('OUTCOME_ASSERTION',same?status===c.expectedStatusId:null,'Independent Jira read confirms the expected target status.','The observed Jira state does not match the approved target.',{ref,expected:c.expectedStatusId,observed:status||null}));
      }catch(e){replace('OUTCOME_ASSERTION',unknown('OUTCOME_ASSERTION','Independent final state',e,ref));}
      try{
        const p=await platform.page(c.policyId);
        const dep=c.dependencyKey?await platform.issue(c.dependencyKey):null;
        const currentPolicy=p.version===c.policyVersion;
        const depCurrent=!c.dependencyKey||String(dep?.fields?.status?.id)===c.dependencyStatusId;
        replace('FRESHNESS',check('FRESHNESS',currentPolicy&&depCurrent?STATE.PASS:STATE.STALE,currentPolicy&&depCurrent?'Policy and prerequisite still match the approved contract after execution.':'Policy or prerequisite changed during execution.',{ref:{product:'Confluence',id:c.policyId},observed:p.version,expected:c.policyVersion}));
      }catch(e){replace('FRESHNESS',unknown('FRESHNESS','Post-execution source freshness',e,{product:'Confluence',id:c.policyId}));}
      const run=await saveRun(c,who,f,a.rows,'EXECUTION');
      await db.set(lock,{state:'DONE',runId:run.id,at:now(),actor:who});
      return run;
    },
    async remediate(id,runId,checkId,confirm,who){
      const c=await contract(id,who);
      if(confirm!==true)throw new DomainError('Explicit confirmation is required to create a Jira remediation issue.');
      const run=await db.get('run:'+safeId(id)+':'+safeId(runId));
      if(!run||run.contractRevision!==c.revision)throw new DomainError('Only current-version test findings can be remediated.');
      const row=run.results.find(r=>r.id===checkId);
      if(!row||![STATE.FAIL,STATE.UNKNOWN,STATE.STALE].includes(row.status))throw new DomainError('Pick a failed, blocked or stale check.');
      const rid=fingerprint({id,revision:c.revision,checkId}).slice(0,24);
      const k='remediation:'+id+':'+rid;
      const existing=await db.get(k);
      if(existing?.issueKey)return existing;
      if(!await db.claim(k,{state:'STARTED',at:now()}))throw new DomainError('A remediation creation is pending or uncertain. Inspect the Jira lab before retrying.','DUPLICATE');
      const p=await platform.project(c.projectKey);if(!allowedLabName(p.name)&&!/^CP(LAB|TEST)/.test(p.key))throw new DomainError('Lab project designation no longer valid.');
      const made=await platform.createIssue({project:c.projectKey,issueTypeId:c.issueTypeId,summary:'[CP FIX] '+row.title+' — '+c.title,description:'Synthetic lab remediation.\nContract '+c.id+' rev '+c.revision+'\nRun '+run.id+'\nCheck '+row.type+'\n'+row.message+'\nRemediate using authorized controls, then run a new verification. Closing this ticket does not verify the process.',labels:['continuityproof-remediation',labMarker]});
      const out={state:'CREATED',issueKey:made.key,runId:run.id,checkId,createdAt:now()};await db.set(k,out);return out;
    },
    async graph(id,cloudId,who){const c=await contract(id,who);return platform.graph(cloudId,who,c.policyId);},
    async discoverGraph(policyId,cloudId,who){await platform.page(policyId);return platform.graph(cloudId,who,policyId);},
    async proposal(id,scenario,who){
      const p=await platform.page(pageId(id));
      return {policy:p,scenario:String(scenario||'Business process').slice(0,100),suggestedChecks:CHECKS.map(([type,title,description])=>({type,title,description})),note:'Read-only proposal. Configure expected status, scope, actor, and prerequisites; owner must approve in the application. No verification has occurred.'};
    },
    async markChange(event){
      const type=String(event?.eventType||'');
      const changedAt=now();
      const page=event?.content?.id||event?.page?.id;
      const issue=event?.issue?.key;
      if(type.includes('confluence')&&page&&/^\d+$/.test(String(page)))await db.set('change:page:'+String(page),{changedAt,type});
      if(type.includes('jira')&&issue){try{await db.set('change:issue:'+issueKey(issue),{changedAt,type});}catch{}}
    }
  };
}
