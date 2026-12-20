import api,{ route } from '@forge/api';
import { accountId,pageId,projectKey,issueKey,DomainError } from '../domain/engine.js';

export class ApiError extends Error{
  constructor(product,status,message){super(message);this.name='ApiError';this.product=product;this.status=status;}
}
async function response(r,product,operation){
  if(!r.ok)throw new ApiError(product,r.status,product+' '+operation+' returned HTTP '+r.status+'.');
  if(r.status===204)return null;
  try{return await r.json();}catch{throw new ApiError(product,r.status,product+' returned an unexpected response.');}
}
const json=body=>({method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body)});
const j=(path,options)=>api.asUser().requestJira(path,options);
const c=(path,options)=>api.asUser().requestConfluence(path,options);
const trimProject=p=>({id:String(p.id),key:p.key,name:p.name,issueTypes:(p.issueTypes||[]).filter(x=>!x.subtask).map(x=>({id:String(x.id),name:x.name}))});
export const atlassian={
  async me(){const v=await response(await j(route`/rest/api/3/myself`),'Jira','identity');return {accountId:accountId(v.accountId),displayName:v.displayName||'Current user'}},
  async projects(){const v=await response(await j(route`/rest/api/3/project/search?maxResults=50&expand=issueTypes`),'Jira','projects');return (v.values||[]).map(trimProject);},
  async project(key){return trimProject(await response(await j(route`/rest/api/3/project/${projectKey(key)}?expand=issueTypes`),'Jira','project'));},
  async statuses(key){const v=await response(await j(route`/rest/api/3/project/${projectKey(key)}/statuses`),'Jira','statuses');return v.map(it=>({id:String(it.id),name:it.name,statuses:(it.statuses||[]).map(s=>({id:String(s.id),name:s.name}))}));},
  async people(query){const v=await response(await j(route`/rest/api/3/user/search?query=${String(query).slice(0,100)}&maxResults=15`),'Jira','user search');return v.filter(x=>x.active&&x.accountType==='atlassian').map(x=>({accountId:x.accountId,displayName:x.displayName}));},
  async issue(key){return await response(await j(route`/rest/api/3/issue/${issueKey(key)}?fields=summary,description,project,status,labels,assignee,issuetype`),'Jira','issue read');},
  async page(id){const v=await response(await c(route`/wiki/api/v2/pages/${pageId(id)}`),'Confluence','page read');return {id:String(v.id),title:v.title,version:v.version?.number};},
  async permissionPage(id,actor){const v=await response(await c(route`/wiki/rest/api/content/${pageId(id)}/permission/check`,json({subject:{type:'user',identifier:accountId(actor)},operation:'read'})),'Confluence','permission check');return typeof v.hasPermission==='boolean'?v.hasPermission:null;},
  async permissionIssue(key){const perms='BROWSE_PROJECTS,TRANSITION_ISSUES';const v=await response(await j(route`/rest/api/3/mypermissions?issueKey=${issueKey(key)}&permissions=${perms}`),'Jira','permissions');const p=v.permissions||{};return {browse:p.BROWSE_PROJECTS?.havePermission,transition:p.TRANSITION_ISSUES?.havePermission};},
  async transitions(key){const v=await response(await j(route`/rest/api/3/issue/${issueKey(key)}/transitions?expand=transitions.fields`),'Jira','transitions');return (v.transitions||[]).map(x=>({id:String(x.id),name:x.name,targetId:String(x.to?.id),targetName:x.to?.name,requiredFields:Object.entries(x.fields||{}).filter(([,f])=>f.required&&!f.hasDefaultValue).map(([name])=>name)}));},
  async transition(key,id){if(!/^\d+$/.test(id))throw new DomainError('Invalid transition ID.');return response(await j(route`/rest/api/3/issue/${issueKey(key)}/transitions`,json({transition:{id}})),'Jira','transition');},
  async createIssue({project,issueTypeId,summary,description,labels}){
    if(!/^\d+$/.test(issueTypeId))throw new DomainError('Invalid issue type.');
    const body={fields:{project:{key:projectKey(project)},issuetype:{id:issueTypeId},summary:summary.slice(0,240),description:{type:'doc',version:1,content:description.split('\n').filter(Boolean).map(t=>({type:'paragraph',content:[{type:'text',text:t}]}))},labels}};
    const v=await response(await j(route`/rest/api/3/issue`,json(body)),'Jira','create lab issue');return {id:String(v.id),key:v.key};
  },
  async graph(cloudId,userId,page){
    const actor=accountId(userId);
    const query='query ContinuityProof_DiscoverContext($userId: ID!, $pageId: ID!) { atlassianUserAssignedJiraWorkItems(userId:$userId,first:10){edges{node{... on JiraWorkItem{id}}}} confluencePageContributors(id:$pageId,first:15){edges{node{... on AtlassianUser{id accountId}}}} confluencePageCreator(id:$pageId,first:5){edges{node{... on AtlassianUser{id accountId}}}} }';
    if(!cloudId||!page)throw new DomainError('Site and policy are required.');
    const vars={userId:'ari:cloud:identity::user/'+actor,pageId:'ari:cloud:confluence:'+cloudId+':page/'+pageId(page)};
    const returned=await api.asUser().requestTeamworkGraph(query,vars,'ContinuityProof_DiscoverContext',undefined,{'X-Query-Context':'ari:cloud:platform::site/'+cloudId});
    const v=await response(returned,'Teamwork Graph','context query');
    const ids=(k)=>(v.data?.[k]?.edges||[]).map(e=>e.node?.id).filter(x=>typeof x==='string');
    const people=['confluencePageContributors','confluencePageCreator'].flatMap(k=>(v.data?.[k]?.edges||[]).map(e=>e.node?.accountId||e.node?.id?.split('/').at(-1)).filter(Boolean));
    const errors=(v.errors||[]).map(e=>String(e.message||'Graph response error').slice(0,240));
    return {workItems:ids('atlassianUserAssignedJiraWorkItems'),contributors:[...new Set(people)],partial:errors.length>0,errors,source:'Teamwork Graph',observedAt:new Date().toISOString()};
  }
};
