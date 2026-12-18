import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, CheckCheck, Clipboard, FileText, HelpCircle, ListChecks, Sparkles, Send, LayoutDashboard, UserRound, BriefcaseBusiness, Copy, Download, RefreshCw, ShieldCheck, Moon, Sun } from 'lucide-react'
import { AccountButton, type CloudAccess } from './AuthGate'
import { supabase } from './lib/backend'

type Brief = { confirmed:string; unclear:string; missing:string; deliverables:string[]; questions:string }
type Milestone = {id:string; title:string; dueDate:string; status:'Planned'|'In progress'|'Complete'; estimateHours:number; dependsOn:string[]}
type TimelinePeriod = 'Under 2 weeks'|'2–4 weeks'|'1–2 months'|'Specific date'|'Flexible'
type DailyTask = {id:string; title:string; plannedDate:string; estimateHours:number; status:'Planned'|'In progress'|'Complete'}
type ActivityEvent = {id:string; at:string; actor:'Client'|'Freelancer'|'System'; message:string}
type BriefVersionSnapshot = {brief:Brief; clientAnswers:Record<string,string>; followUpQuestions:string[]; freelancerEstimate:string; paymentTerms:string; status:Project['status']; scopeConflicts:string[]}
type BriefVersion = {id:string; version:number; at:string; actor:'Client'|'Freelancer'; action:string; snapshot:BriefVersionSnapshot}
type Project = {
 id:string; title:string; clientName:string; clientEmail:string; originalRequest:string;
 timelinePeriod:TimelinePeriod; targetDate:string; milestones:Milestone[];
 brief:Brief; status:'Request submitted'|'Client answers received'|'Brief in review'|'Changes requested'|'Approved';
 token?:string; createdAt:string; updatedAt:string;
 questionnaire:string[]; clientAnswers:Record<string,string>; followUpQuestions:string[];
 freelancerEstimate:string; paymentTerms:string; dailyTasks:DailyTask[]; activity:ActivityEvent[];
 clientApproved:boolean; freelancerApproved:boolean; briefHistory:BriefVersion[]; scopeConflicts:string[];
 freelancerHoursPerWeek:number; clientReviewDays:number;
 accessRole?:'client'|'freelancer'
}
const STORAGE_KEY='briefready_round2_projects_v1'
const THEME_KEY='briefready_round2_theme_v1'
const sample = "I need a modern website for my small clothing business. It should look professional and work well on phones. Customers should be able to see our products and contact us. I want it done soon, maybe in a few weeks. I have some photos but I am not sure what else you need. Please make it attractive and easy to use."
const clientQuestions=[
 "What is your target delivery date, and are there any fixed milestones?",
 "Freelancer: Based on the confirmed scope, what delivery estimate can you commit to?",
 "Which payment structure do you prefer: an upfront advance plus final balance, milestone payments, or full payment after delivery?",
 "If there is an advance, what amount or percentage is due to start, and when is the remaining balance due?",
 "Should payments depend on milestone approval? If so, which milestones and amounts?",
 "What budget range should the freelancer plan around?",
 "Who is the primary audience, and what should they feel, understand, or do?",
 "What tone, mood, visual style, or brand personality should guide the work?",
 "Which references inspire you, and what specifically do you like about them?",
 "Are there styles, colors, words, features, or approaches you want the freelancer to avoid?",
 "Who will provide copy, images, logos, brand assets, and approvals, and by what dates?",
 "What will count as successful delivery, who gives final approval, and how many revisions are expected?",
 "How quickly can you review milestones and send feedback to keep the schedule on track?",
 "Freelancer: What assumptions, access, or client decisions are needed before work can begin?"
]

function buildQuestionnaire(source:string){
 const lower=source.toLowerCase();const qs=[...clientQuestions]
 if(/website|web app|mobile app|software|platform/.test(lower))qs.push("Which pages, screens, or user flows are essential for the first release?","Do you already have a domain, hosting, and any existing code or design files?")
 if(/brand|logo|clothing|fashion|visual|design/.test(lower))qs.push("Do you have a brand guide, logo files, colors, or typography to follow?","Which examples show the visual direction you want, and what do you like about them?")
 if(/shop|store|product|checkout|payment/.test(lower))qs.push("How many products or categories should be included, and who supplies their photos and details?","Which checkout, shipping, tax, or payment services should be connected?")
 return [...new Set(qs)]
}
function createBriefDraft(source:string):Brief {
 const lower=source.toLowerCase()
 const sentences=source.trim().split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim()).filter(Boolean)
 const confirmed:string[]=[], unclear:string[]=[], missing:string[]=[]
 const add=(arr:string[],v:string)=>{if(!arr.includes(v))arr.push(v)}
 sentences.forEach(sentence=>{
  if(/\b(maybe|perhaps|soon|somehow|attractive|professional|modern|easy to use|user.?friendly|few weeks|as soon as possible|nice|good)\b/i.test(sentence))
   add(unclear,`“${sentence}” — the intention is stated, but the exact expectation needs clarification.`)
  else add(confirmed,`“${sentence}”`)
 })
 if(!/\b(deadline|by (monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d)|date|within \d+ (day|week))\b/.test(lower))missing.push("A specific target launch or delivery date.")
 if(!/\b(budget|₹|rs\.?|inr|\$|usd|cost|price range)\b/.test(lower))missing.push("The project budget or acceptable cost range.")
 if(!/\b(home page|homepage|product page|checkout|cart|payment|contact page|about page|number of pages|pages)\b/.test(lower))missing.push("The exact pages, screens, and features required.")
 if(!/\b(hosting|domain|domain name|website address)\b/.test(lower))missing.push("Who will provide the domain name and hosting?")
 if(!/\b(revision|revisions|approve|approval|acceptance criteria)\b/.test(lower))missing.push("How the client will review the work and approve the final delivery.")
 if(!/\b(content|copy|text|product descriptions|logo|brand guide|brand guidelines)\b/.test(lower))missing.push("Who will provide website text, product details, logo, and brand assets.")
 if(!unclear.length)unclear.push("No obviously vague phrase was detected by the starter checks. Confirm the scope and expectations with the client.")
 const deliverables:string[]=[]
 if(/\bwebsite|web site|webpage|web page\b/.test(lower))deliverables.push("Website structure and agreed page list","Responsive layout for mobile and desktop")
 if(/\bproduct|catalog|shop|clothing|store|e-?commerce\b/.test(lower))deliverables.push("Product listing or catalogue with client-provided product information")
 if(/\bcontact|email|phone|message\b/.test(lower))deliverables.push("Contact section or contact method")
 if(/\bphoto|image|gallery\b/.test(lower))deliverables.push("Placement of client-provided images")
 if(!deliverables.length)deliverables.push("Written list of agreed project outputs")
 deliverables.push("Testing against the approved requirements","Final handover and client review")
 const qs=buildQuestionnaire(source)
 return {confirmed:confirmed.join('\n'),unclear:unclear.join('\n'),missing:missing.join('\n'),deliverables,questions:qs.map((q,i)=>`${i+1}. ${q}`).join('\n')}
}
function buildMilestones(brief:Brief,period:TimelinePeriod,targetDate:string,createdAt:string):Milestone[]{
 const deliverables=brief.deliverables.length?brief.deliverables:["Confirm project scope"]
 const titles=["Confirm scope and milestones",...deliverables,"Client review and final handover"]
 const end=targetDate?new Date(targetDate+'T12:00:00'):new Date(createdAt)
 if(!targetDate){const days:Record<TimelinePeriod,number>={'Under 2 weeks':14,'2–4 weeks':28,'1–2 months':60,'Specific date':0,'Flexible':0};end.setDate(end.getDate()+days[period])}
 const hasDates=Boolean(targetDate)||period!=='Flexible'
 const rows=titles.map((title,index)=>{const day=hasDates?new Date(new Date(createdAt).getTime()+(end.getTime()-new Date(createdAt).getTime())*index/Math.max(1,titles.length-1)):null;return{id:crypto.randomUUID(),title,dueDate:day?day.toISOString().slice(0,10):'',status:index===0?'In progress' as const:'Planned' as const,estimateHours:index===0?2:index===titles.length-1?4:8,dependsOn:index?[] as string[]:[] as string[]}})
 return rows.map((row,index)=>({...row,dependsOn:index?[rows[index-1].id]:[]}))
}
function briefSnapshot(project:Project,brief:Brief=project.brief):BriefVersionSnapshot{return{brief:{...brief,deliverables:[...brief.deliverables]},clientAnswers:{...project.clientAnswers},followUpQuestions:[...project.followUpQuestions],freelancerEstimate:project.freelancerEstimate||'',paymentTerms:project.paymentTerms||'',status:project.status,scopeConflicts:[...(project.scopeConflicts||[])]}}
function recordBriefVersion(project:Project,actor:'Client'|'Freelancer',action:string):Project{
 const snapshot=briefSnapshot(project)
 const history=project.briefHistory||[]
 if(history.length&&JSON.stringify(history[history.length-1].snapshot)===JSON.stringify(snapshot))return project
 return{...project,briefHistory:[...history,{id:crypto.randomUUID(),version:(history[history.length-1]?.version||0)+1,at:new Date().toISOString(),actor,action,snapshot}]}
}
function historyDiff(before:BriefVersionSnapshot,after:BriefVersionSnapshot){
 const stringify=(value:unknown)=>Array.isArray(value)?value.join('\n'):typeof value==='object'&&value!==null?JSON.stringify(value,null,2):String(value??'')
 const fields:Array<[string,unknown,unknown]>=[
  ['Confirmed requirements',before.brief.confirmed,after.brief.confirmed],
  ['Unclear scope',before.brief.unclear,after.brief.unclear],
  ['Missing decisions',before.brief.missing,after.brief.missing],
  ['Deliverables',before.brief.deliverables,after.brief.deliverables],
  ['Questions for the client',before.brief.questions,after.brief.questions],
  ['Client answers',before.clientAnswers,after.clientAnswers],
  ['Follow-up items',before.followUpQuestions,after.followUpQuestions],
  ['Potential scope conflicts',before.scopeConflicts,after.scopeConflicts],
  ['Freelancer estimate',before.freelancerEstimate,after.freelancerEstimate],
  ['Payment terms',before.paymentTerms,after.paymentTerms],
  ['Project status',before.status,after.status],
 ]
 return fields.filter(([,oldValue,newValue])=>stringify(oldValue)!==stringify(newValue)).map(([label,oldValue,newValue])=>({label,before:stringify(oldValue)||'—',after:stringify(newValue)||'—'}))
}
function localDateString(date=new Date()){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')}
function addWorkingDays(dateValue:string,days:number){const date=new Date(dateValue+'T12:00:00');let left=Math.max(0,Math.floor(days));while(left>0){date.setDate(date.getDate()+1);if(date.getDay()!==0&&date.getDay()!==6)left--}return localDateString(date)}
function milestoneDurationDays(hours:number,availabilityHours:number){const capacity=Math.max(1,Math.min(80,availabilityHours))/5;return Math.max(1,Math.ceil(Math.max(.5,Math.min(5000,Number(hours)||.5))/capacity))}
function calculateMilestonePlan(project:Project){
 const milestones=project.milestones||[]
 const dates=new Map<string,string>()
 milestones.filter(m=>m.status==='Complete'&&m.dueDate).forEach(m=>dates.set(m.id,m.dueDate))
 const pending=milestones.filter(m=>m.status!=='Complete').map(m=>({...m,dependsOn:Array.isArray(m.dependsOn)?m.dependsOn:[]}))
 let cycleDetected=false
 const today=localDateString()
 const reviewDays=Math.max(0,Math.min(30,Number(project.clientReviewDays)||0))
 const availability=Math.max(1,Math.min(80,Number(project.freelancerHoursPerWeek)||25))
 let workDays=0
 let reviewBuffers=0
 let cursor=today
 for(const completed of milestones.filter(m=>m.status==='Complete'&&m.dueDate)){
  const next=addWorkingDays(completed.dueDate,reviewDays+1)
  if(next>cursor)cursor=next
 }
 while(pending.length){
  const readyIndex=pending.findIndex(m=>m.dependsOn.every(id=>dates.has(id)||!milestones.some(other=>other.id===id)))
  if(readyIndex<0)cycleDetected=true
  const [milestone]=pending.splice(readyIndex<0?0:readyIndex,1)
  const dependencyDates=milestone.dependsOn.map(id=>dates.get(id)).filter((value):value is string=>Boolean(value))
  let start=cursor
  for(const dueDate of dependencyDates){const candidate=addWorkingDays(dueDate,reviewDays+1);if(candidate>start)start=candidate}
  if(dependencyDates.length)reviewBuffers+=reviewDays
  const duration=milestoneDurationDays(milestone.estimateHours,availability)
  workDays+=duration
  const dueDate=addWorkingDays(start,duration-1)
  dates.set(milestone.id,dueDate)
  cursor=addWorkingDays(dueDate,1)
 }
 const result=milestones.map(m=>({...m,dueDate:dates.get(m.id)||m.dueDate,dependsOn:Array.isArray(m.dependsOn)?m.dependsOn:[]}))
 const finish=result.reduce((latest,m)=>m.dueDate>latest?m.dueDate:latest,'')
 return{milestones:result,finish,workDays,reviewBuffers,cycleDetected}
}
function propagateDependentMilestones(project:Project,milestones:Milestone[],rootIds:string[]){
 const proposed={...project,milestones}
 if(calculateMilestonePlan(proposed).cycleDetected)return{milestones,pushed:[] as Array<{title:string;from:string;to:string}>,cycleDetected:true}
 let result=milestones.map(m=>({...m,dependsOn:[...(m.dependsOn||[])]}))
 let frontier=[...rootIds]
 const pushed:Array<{title:string;from:string;to:string}>=[]
 for(let round=0;round<result.length&&frontier.length;round++){
  const nextFrontier:string[]=[]
  for(const milestone of result){
   if(milestone.status==='Complete'||!milestone.dependsOn.some(id=>frontier.includes(id)))continue
   const dependencies=milestone.dependsOn.map(id=>result.find(item=>item.id===id)).filter((item):item is Milestone=>Boolean(item))
   if(!dependencies.length)continue
   let start=localDateString()
   for(const dependency of dependencies){if(!dependency.dueDate)continue;const candidate=addWorkingDays(dependency.dueDate,Math.max(0,Number(project.clientReviewDays)||0)+1);if(candidate>start)start=candidate}
   const duration=milestoneDurationDays(milestone.estimateHours,project.freelancerHoursPerWeek)
   const nextDue=addWorkingDays(start,duration-1)
   if(!milestone.dueDate||nextDue>milestone.dueDate){const from=milestone.dueDate||'not scheduled';result=result.map(item=>item.id===milestone.id?{...item,dueDate:nextDue}:item);pushed.push({title:milestone.title,from,to:nextDue});nextFrontier.push(milestone.id)}
  }
  frontier=nextFrontier
 }
 return{milestones:result,pushed,cycleDetected:false}
}
function buildDailyTasks(p:Project):DailyTask[]{
 const items=[...new Set([...p.brief.deliverables,...p.milestones.map(m=>m.title)].filter(Boolean))].slice(0,12);const start=new Date(p.createdAt);const dated=p.targetDate?new Date(p.targetDate+'T12:00:00'):null;return items.map((title,i)=>{const day=dated?new Date(start.getTime()+(dated.getTime()-start.getTime())*(i+1)/items.length):null;return{id:crypto.randomUUID(),title,plannedDate:day?day.toISOString().slice(0,10):'',estimateHours:2,status:i===0?'In progress':'Planned'}})
}
function loadProjects():Project[]{try{return (JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]') as Partial<Project>[]).map(raw=>{const p=raw as Project;const timelinePeriod=p.timelinePeriod||'Flexible';const createdAt=p.createdAt||new Date().toISOString();const questionnaire=p.questionnaire||buildQuestionnaire(p.originalRequest||'');const milestones=Array.isArray(p.milestones)?p.milestones.map(m=>({...m,estimateHours:Number(m.estimateHours)||8,dependsOn:Array.isArray(m.dependsOn)?m.dependsOn:[]})):buildMilestones(p.brief,timelinePeriod,p.targetDate||'',createdAt);const project:Project={...p,timelinePeriod,targetDate:p.targetDate||'',questionnaire,clientAnswers:p.clientAnswers||{},followUpQuestions:p.followUpQuestions||[],freelancerEstimate:p.freelancerEstimate||'',paymentTerms:p.paymentTerms||'',dailyTasks:p.dailyTasks||[],activity:p.activity||[],briefHistory:Array.isArray(p.briefHistory)?p.briefHistory:[],scopeConflicts:Array.isArray(p.scopeConflicts)?p.scopeConflicts:[],freelancerHoursPerWeek:Number(p.freelancerHoursPerWeek)||25,clientReviewDays:Number.isFinite(Number(p.clientReviewDays))?Number(p.clientReviewDays):2,clientApproved:p.clientApproved??p.status==='Approved',freelancerApproved:p.freelancerApproved??(p.status==='Approved'||p.status==='Brief in review'),milestones};return project.briefHistory.length?project:recordBriefVersion(project,project.accessRole==='freelancer'?'Freelancer':'Client','Initial saved project snapshot')})}catch{return []}}
function saveProjects(p:Project[]){localStorage.setItem(STORAGE_KEY,JSON.stringify(p))}
function makeToken(){return `BR-${new Date().getFullYear()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`}
function briefText(p:Project){return `BRIEFREADY — PROJECT BRIEF\nProject: ${p.title}\nClient: ${p.clientName}\nFreelancer delivery estimate: ${p.freelancerEstimate||'Not proposed'}\nPayment terms: ${p.paymentTerms||'Not proposed'}\n\nORIGINAL CLIENT REQUEST\n${p.originalRequest}\n\nCONFIRMED REQUIREMENTS\n${p.brief.confirmed}\n\nUNCLEAR REQUIREMENTS\n${p.brief.unclear}\n\nMISSING DECISIONS\n${p.brief.missing}\n\nDELIVERABLES\n${p.brief.deliverables.map(x=>`- ${x}`).join('\n')}\n\nQUESTIONS FOR THE CLIENT\n${p.brief.questions}\n\nStatus: ${p.status}${p.token?`\nProject reference: ${p.token}`:''}`}
export default function App({cloud}:{cloud:CloudAccess}){
 const routeParams=new URLSearchParams(window.location.search)
 const trackingToken=routeParams.get('track')
 const reviewProjectId=routeParams.get('review')
 const reviewRole=routeParams.get('role')
 const reviewWindow=Boolean(reviewProjectId)
 const [role,setRole]=useState<'client'|'freelancer'>('client')
 const [theme,setTheme]=useState<'light'|'dark'>(()=>{const requested=routeParams.get('theme');if(trackingToken||reviewProjectId)return requested==='light'||requested==='dark'?requested:'dark';try{const saved=localStorage.getItem(THEME_KEY);return saved==='light'||saved==='dark'?saved:'light'}catch{return 'light'}})
 const [projects,setProjects]=useState<Project[]>([])
 const [projectsLoaded,setProjectsLoaded]=useState(false)
 const [cloudOwners,setCloudOwners]=useState<Record<string,string>>({})
 const [cloudSavedIds,setCloudSavedIds]=useState<Record<string,boolean>>({})
 const [loadedCloudUser,setLoadedCloudUser]=useState('')
 const cloudSnapshots=useRef<Record<string,string>>({})
 const cloudSaveQueue=useRef<Promise<void>>(Promise.resolve())
 const [inviteEmail,setInviteEmail]=useState('')
 const [inviteAccessRole,setInviteAccessRole]=useState<'client'|'freelancer'>('freelancer')
 const [inviteLink,setInviteLink]=useState('')
 const [inviteBusy,setInviteBusy]=useState(false)
 const [request,setRequest]=useState('')
 const [timelinePeriod,setTimelinePeriod]=useState<TimelinePeriod>('Flexible')
 const [targetDate,setTargetDate]=useState('')
 const [showTimeline,setShowTimeline]=useState(false)
 const [showLearn,setShowLearn]=useState(false)
 const [title,setTitle]=useState('Clothing Brand Website')
 const [clientName,setClientName]=useState('Demo Client')
 const [clientEmail,setClientEmail]=useState('')
 const [activeId,setActiveId]=useState('')
 const [brief,setBrief]=useState<Brief|null>(null)
 const [checked,setChecked]=useState<boolean[]>([])
 const [historyCompareVersion,setHistoryCompareVersion]=useState<number|null>(null)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [tokenInput,setTokenInput]=useState('')
 const [tokenResult,setTokenResult]=useState<Project|null>(null)
 const [copied,setCopied]=useState(false)
 const [sendPhase,setSendPhase]=useState<'idle'|'storm'|'flying'|'sent'>('idle')
 const [flightStart,setFlightStart]=useState({x:0,y:0})
 const [flightCurve,setFlightCurve]=useState({p25:{x:0,y:0},p50:{x:0,y:0},p75:{x:0,y:0},end:{x:0,y:0}})
 const cloudMode=Boolean(supabase&&cloud.session)
 const cloudUserId=cloud.session?.user.id||''
 useEffect(()=>{
  if(!theme)return
  document.documentElement.dataset.theme=theme
  localStorage.setItem(THEME_KEY,theme)
  if(!cloudMode){if(!projectsLoaded){setProjects(loadProjects());setProjectsLoaded(true)};return}
  if(!supabase||!cloudUserId)return
  if(loadedCloudUser===cloudUserId)return
  let alive=true
  setProjectsLoaded(false)
  async function loadSharedProjects(){
   try{
    const {data:members,error:memberError}=await supabase!.from('project_members').select('project_id,role').eq('user_id',cloudUserId)
    if(memberError)throw memberError
    const ids=(members||[]).map(member=>member.project_id)
    if(!ids.length){if(alive){setProjects([]);setCloudOwners({});setCloudSavedIds({});setProjectsLoaded(true);setLoadedCloudUser(cloudUserId)};return}
    const {data:rows,error:projectError}=await supabase!.from('projects').select('id,owner_id,data').in('id',ids)
    if(projectError)throw projectError
    if(!alive)return
    const roles=new Map((members||[]).map(member=>[member.project_id,member.role as 'client'|'freelancer']))
    const valid=(rows||[]).filter(row=>row.data&&typeof row.data==='object').map(row=>{const raw=row.data as Project;const project:Project={...raw,accessRole:roles.get(row.id)||'client',briefHistory:Array.isArray(raw.briefHistory)?raw.briefHistory:[],scopeConflicts:Array.isArray(raw.scopeConflicts)?raw.scopeConflicts:[],freelancerHoursPerWeek:Number(raw.freelancerHoursPerWeek)||25,clientReviewDays:Number.isFinite(Number(raw.clientReviewDays))?Number(raw.clientReviewDays):2,milestones:Array.isArray(raw.milestones)?raw.milestones.map(m=>({...m,estimateHours:Number(m.estimateHours)||8,dependsOn:Array.isArray(m.dependsOn)?m.dependsOn:[]})):[]};return project.briefHistory.length?project:recordBriefVersion(project,project.accessRole==='freelancer'?'Freelancer':'Client','Initial saved project snapshot')})
    setProjects(valid)
    setCloudOwners(Object.fromEntries((rows||[]).map(row=>[row.id,row.owner_id])))
    setCloudSavedIds(Object.fromEntries(valid.map(project=>[project.id,true])))
    cloudSnapshots.current=Object.fromEntries((rows||[]).map(row=>[row.id,JSON.stringify(row.data)]))
    setProjectsLoaded(true)
    setLoadedCloudUser(cloudUserId)
   }catch(error){if(alive){setError(error instanceof Error?error.message:'Could not load shared projects. Refresh to try again.');setProjectsLoaded(true)}}
  }
  void loadSharedProjects()
  return()=>{alive=false}
 },[theme,cloudMode,cloudUserId,loadedCloudUser])
 useEffect(()=>{if(projectsLoaded&&!cloudMode){try{saveProjects(projects)}catch{setError('Browser storage is unavailable. Export your project key before closing this page.')}}},[projects,projectsLoaded,cloudMode])
 useEffect(()=>{
  if(!projectsLoaded||!cloudMode||!supabase||!cloudUserId)return
  const timer=window.setTimeout(()=>{
   cloudSaveQueue.current=cloudSaveQueue.current.then(async()=>{
    for(const project of projects){
     const {accessRole:_accessRole,...data}=project
     const snapshot=JSON.stringify(data)
     if(cloudSnapshots.current[project.id]===snapshot)continue
     const ownerId=cloudOwners[project.id]
     const result=ownerId
      ? await supabase!.functions.invoke('save-project',{body:{project,role}})
      : await supabase!.from('projects').insert({id:project.id,owner_id:cloudUserId,data})
     let syncError=result.error
     if(!ownerId&&syncError?.code==='23505'){
      const {data:existing,error:lookupError}=await supabase!.from('projects').select('owner_id').eq('id',project.id).maybeSingle()
      if(!lookupError&&existing?.owner_id===cloudUserId)syncError=null
      else if(lookupError)syncError=lookupError
     }
     if(syncError){setError(`Could not sync “${project.title}”: ${syncError.message}`);continue}
     cloudSnapshots.current[project.id]=snapshot
     if(!ownerId)setCloudOwners(old=>({...old,[project.id]:cloudUserId}))
     setCloudSavedIds(old=>({...old,[project.id]:true}))
    }
   }).catch(()=>setError('Could not sync your shared projects. Refresh and try again.'))
  },300)
  return()=>window.clearTimeout(timer)
 },[projects,projectsLoaded,cloudMode,cloudUserId,cloudOwners,role])
 useEffect(()=>{if(cloud.inviteRole)setRole(cloud.inviteRole)},[cloud.inviteRole])
 useEffect(()=>{if(!reviewProjectId||!projectsLoaded)return;const project=projects.find(item=>item.id===reviewProjectId);if(!project)return;if(reviewRole==='client'||reviewRole==='freelancer')setRole(reviewRole);setActiveId(project.id);setBrief(project.brief);setShowTimeline(false)},[reviewProjectId,reviewRole,projectsLoaded,projects])
 useEffect(()=>{if(cloud.message)setNotice(cloud.message)},[cloud.message])
 useEffect(()=>{if(cloud.session?.user.email){setClientEmail(cloud.session.user.email);setClientName(cloud.session.user.user_metadata?.full_name||cloud.session.user.email.split('@')[0])}},[cloud.session?.user.id])
 const visibleProjects=cloudMode?projects.filter(p=>p.accessRole===role||(role==='freelancer'&&cloudOwners[p.id]===cloudUserId)):projects
 const active=visibleProjects.find(p=>p.id===activeId)||null
 const selectedHistory=active?.briefHistory?.find(version=>version.version===historyCompareVersion)||null
 const currentHistorySnapshot=active?briefSnapshot(active,brief||active.brief):null
 const comparedHistory=selectedHistory&&currentHistorySnapshot?historyDiff(selectedHistory.snapshot,currentHistorySnapshot):[]
 const plannerEstimate=active?calculateMilestonePlan(active):null
 const pending=visibleProjects.filter(p=>p.status==='Request submitted'||p.status==='Client answers received'||p.status==='Changes requested')
 const review=visibleProjects.filter(p=>p.status==='Brief in review')
 const approved=visibleProjects.filter(p=>p.status==='Approved')
 function createRequest(event:React.MouseEvent<HTMLButtonElement>){
  if(timelinePeriod==='Specific date'&&!targetDate){setError('Choose the requested delivery date.');return}
  if(request.trim().length<20){setError('Please enter at least 20 characters for the client request.');return}
  if(!title.trim()||!clientName.trim()){setError('Add a project name and client name.');return}
  const createdAt=new Date().toISOString();const brief=createBriefDraft(request);const questionnaire=buildQuestionnaire(request)
  const p:Project={id:crypto.randomUUID(),title,clientName,clientEmail,originalRequest:request,timelinePeriod,targetDate:timelinePeriod==='Specific date'?targetDate:'',milestones:buildMilestones(brief,timelinePeriod,timelinePeriod==='Specific date'?targetDate:'',createdAt),brief,status:'Request submitted',createdAt,updatedAt:createdAt,questionnaire,clientAnswers:{},followUpQuestions:[],freelancerEstimate:'',paymentTerms:'',dailyTasks:[],activity:[{id:crypto.randomUUID(),at:createdAt,actor:'System' as const,message:'Project request submitted'}],clientApproved:false,freelancerApproved:false,briefHistory:[],scopeConflicts:[],freelancerHoursPerWeek:25,clientReviewDays:2}
  const initialProject=recordBriefVersion(p,'Client','Client submitted the initial request')
  if(cloudMode)initialProject.accessRole='client'
  setProjects(old=>[initialProject,...old]);setActiveId(initialProject.id);setBrief(initialProject.brief);setError('');const buttonRect=event.currentTarget.getBoundingClientRect();const start={x:buttonRect.left+buttonRect.width/2,y:buttonRect.top+buttonRect.height/2};const end={x:window.innerWidth/2,y:window.innerHeight*.43};const dx=end.x-start.x,dy=end.y-start.y,arc=Math.min(155,window.innerHeight*.18);const c1={x:start.x+dx*.28,y:start.y+dy*.28-arc},c2={x:start.x+dx*.72,y:start.y+dy*.72-arc};const pointAt=(t:number)=>{const m=1-t;return{x:m*m*m*start.x+3*m*m*t*c1.x+3*m*t*t*c2.x+t*t*t*end.x-start.x,y:m*m*m*start.y+3*m*m*t*c1.y+3*m*t*t*c2.y+t*t*t*end.y-start.y}};setFlightStart(start);setFlightCurve({p25:pointAt(.25),p50:pointAt(.5),p75:pointAt(.75),end:{x:dx,y:dy}});setNotice('');setSendPhase('storm');window.setTimeout(()=>setSendPhase('flying'),3000);window.setTimeout(()=>setSendPhase('sent'),4450);window.setTimeout(()=>setSendPhase('idle'),6900)
 }
 function openTimeline(id:string){setActiveId(id);setBrief(null);setShowTimeline(true)}
 function openReviewWindow(project:Project){const url=new URL(window.location.href);url.searchParams.delete('track');url.searchParams.set('review',project.id);url.searchParams.set('role',role);url.searchParams.set('theme',theme||'dark');const opened=window.open(url.toString(),`briefready-review-${project.id}`,'popup=yes,width=1180,height=900,resizable=yes,scrollbars=yes');if(!opened){setError('Your browser blocked the review window. Allow pop-ups for this site and try again.');return}opened.opener=null}
 function openProgressWindow(project:Project){if(!project.token)return;const url=new URL(window.location.href);url.searchParams.set('track',project.token);url.searchParams.set('theme',theme||'dark');const opened=window.open(url.toString(),'_blank','popup=yes,width=1080,height=840,resizable=yes,scrollbars=yes');if(!opened){setError('Your browser blocked the progress window. Allow pop-ups for this site and try again.');return}opened.opener=null}
 function answerQuestion(projectId:string,question:string,value:string){setProjects(old=>old.map(p=>p.id===projectId?{...p,clientAnswers:{...p.clientAnswers,[question]:value}}:p))}
 function submitAnswers(project:Project){const all=[...project.questionnaire,...project.followUpQuestions];const vague=/\b(maybe|not sure|soon|whatever|as needed|nice|good|modern|flexible)\b/i;const follow=all.filter(q=>{const a=project.clientAnswers[q]?.trim()||'';return !a||vague.test(a)}).map(q=>{const answer=project.clientAnswers[q]?.trim();return answer?'Please clarify “'+answer+'” for: '+q:'Please add a response for: '+q}).slice(0,6);const now=new Date().toISOString();setProjects(old=>old.map(p=>{if(p.id!==project.id)return p;const next={...p,status:'Client answers received' as const,followUpQuestions:follow,updatedAt:now,activity:[...(p.activity||[]),{id:crypto.randomUUID(),at:now,actor:'Client' as const,message:'Submitted project answers for freelancer review'}]};return recordBriefVersion(next,'Client','Client submitted answers and scope decisions')}));setNotice(follow.length?'Answers sent. '+follow.length+' items need a clearer response.':'Answers sent to the freelancer for review.')}
 function editCommercial(id:string,field:'freelancerEstimate'|'paymentTerms',value:string){setProjects(old=>old.map(p=>p.id===id?{...p,[field]:value}:p))}
 function updateDailyTask(projectId:string,taskId:string,patch:Partial<DailyTask>){setProjects(old=>old.map(p=>p.id===projectId?{...p,dailyTasks:p.dailyTasks.map(t=>t.id===taskId?{...t,...patch}:t),updatedAt:new Date().toISOString()}:p))}
 function updateMilestone(projectId:string,milestoneId:string,patch:Partial<Milestone>){setProjects(old=>old.map(p=>{if(p.id!==projectId)return p;const previous=p.milestones.find(m=>m.id===milestoneId);let milestones=p.milestones.map(m=>m.id===milestoneId?{...m,...patch}:m);let pushed:Array<{title:string;from:string;to:string}>=[];let cycleDetected=false;if(patch.dueDate&&previous&&previous.dueDate&&patch.dueDate>previous.dueDate&&previous.status!=='Complete'){const propagated=propagateDependentMilestones(p,milestones,[milestoneId]);milestones=propagated.milestones;pushed=propagated.pushed;cycleDetected=propagated.cycleDetected;pushed.unshift({title:previous.title,from:previous.dueDate,to:patch.dueDate})}const now=new Date().toISOString();const activity=[...(p.activity||[])];if(pushed.length)activity.push({id:crypto.randomUUID(),at:now,actor:role==='client'?'Client':'Freelancer',message:'Schedule moved later: '+pushed.map(item=>item.title+' ('+item.from+' → '+item.to+')').join('; ')+'. Shared with both project roles.'});if(cycleDetected)setNotice('Dependency cycle found. Fix milestone dependencies before automatic rescheduling.');else if(pushed.length)setNotice('Later dates were rescheduled and the shared project update is visible to both sides.');return{...p,milestones,activity,updatedAt:now}}))}
 function updateSchedule(projectId:string,patch:Partial<Pick<Project,'timelinePeriod'|'targetDate'|'freelancerHoursPerWeek'|'clientReviewDays'>>){setProjects(old=>old.map(p=>{if(p.id!==projectId)return p;const now=new Date().toISOString();const movedLater=Boolean(p.targetDate&&patch.targetDate&&patch.targetDate>p.targetDate);const activity=[...(p.activity||[])];if(movedLater)activity.push({id:crypto.randomUUID(),at:now,actor:role==='client'?'Client':'Freelancer',message:'Schedule moved later: target delivery date changed from '+p.targetDate+' to '+patch.targetDate+'. Shared with both project roles.'});if(movedLater)setNotice('The later target date was recorded and shared with both project roles.');return{...p,...patch,activity,updatedAt:now}}))}
 function reorganizeTimeline(project:Project){const plan=calculateMilestonePlan(project);const slipped=plan.milestones.filter(next=>{const old=project.milestones.find(item=>item.id===next.id);return Boolean(old&&old.status!=='Complete'&&old.dueDate&&next.dueDate&&next.dueDate>old.dueDate)});const now=new Date().toISOString();setProjects(old=>old.map(p=>{if(p.id!==project.id)return p;const activity=[...(p.activity||[])];if(slipped.length)activity.push({id:crypto.randomUUID(),at:now,actor:role==='client'?'Client':'Freelancer',message:'Schedule moved later: capacity-based replanning shifted '+slipped.map(m=>m.title).join(', ')+'. Shared with both project roles.'});return{...p,milestones:plan.milestones,activity,updatedAt:now}}));if(plan.cycleDetected)setNotice('Circular milestone dependencies detected. The estimate is shown in list order; remove a dependency loop to get a reliable schedule.');else if(slipped.length)setNotice('The new dates were saved and a schedule update is visible to both sides.');else setNotice('Dates reorganized from estimates, dependencies, weekly availability, and client review time.')}
 function addMilestone(projectId:string){setProjects(old=>old.map(p=>{if(p.id!==projectId)return p;const id=crypto.randomUUID();const last=p.milestones[p.milestones.length-1];return{...p,milestones:[...p.milestones,{id,title:'New milestone',dueDate:p.targetDate||'',status:'Planned',estimateHours:8,dependsOn:last?[last.id]:[]}],updatedAt:new Date().toISOString()}}))}
 function removeMilestone(projectId:string,milestoneId:string){setProjects(old=>old.map(p=>p.id===projectId?{...p,milestones:p.milestones.filter(m=>m.id!==milestoneId).map(m=>({...m,dependsOn:(m.dependsOn||[]).filter(id=>id!==milestoneId)})),updatedAt:new Date().toISOString()}:p))}
 function updateBrief<K extends keyof Brief>(key:K,value:Brief[K]){if(brief)setBrief({...brief,[key]:value})}
 function updateScopeConflicts(projectId:string,value:string){const scopeConflicts=value.split('\n').map(item=>item.trim()).filter(Boolean).slice(0,30);setProjects(old=>old.map(p=>p.id===projectId?{...p,scopeConflicts,updatedAt:new Date().toISOString()}:p))}
 function commitScopeConflicts(projectId:string){setProjects(old=>old.map(p=>p.id===projectId?recordBriefVersion(p,role==='client'?'Client':'Freelancer','Recorded a scope conflict or unresolved issue'):p))}
 function addQuestionPrompts(){if(!brief)return;const missing=clientQuestions.filter(q=>!brief.questions.includes(q));if(!missing.length){setNotice('All suggested freelancer questions are already included.');return}const count=brief.questions.split('\n').filter(Boolean).length;setBrief({...brief,questions:[brief.questions.trim(),...missing.map((q,i)=>`${count+i+1}. ${q}`)].filter(Boolean).join('\n')});setNotice('Added delivery, payment, and creative discovery questions.')}
 function saveAndSend(){
  if(!active||!brief)return
  if(!active.freelancerEstimate.trim()||!active.paymentTerms.trim()){setError('Add a realistic delivery estimate and clear payment terms before sending the brief.');return}
  const now=new Date().toISOString();const updated=recordBriefVersion({...active,brief,status:'Brief in review' as const,freelancerApproved:true,clientApproved:false,updatedAt:now,activity:[...(active.activity||[]),{id:crypto.randomUUID(),at:now,actor:'Freelancer' as const,message:'Updated the brief, delivery estimate, and payment terms; sent for client approval'}]},'Freelancer','Freelancer revised the scope and sent it for client review')
  setProjects(old=>old.map(p=>p.id===active.id?updated:p));setNotice('Brief sent to the client for confirmation.');setActiveId(active.id);setError('')
 }
 function approve(id:string){
  setProjects(old=>old.map(p=>{if(p.id!==id)return p;const now=new Date().toISOString();const approved=recordBriefVersion({...p,status:'Approved' as const,clientApproved:true,token:p.token||makeToken(),updatedAt:now,activity:[...(p.activity||[]),{id:crypto.randomUUID(),at:now,actor:'Client' as const,message:'Approved the project brief and proposed terms'}]},'Client','Client approved the agreed scope and terms');return{...approved,dailyTasks:approved.dailyTasks.length?approved.dailyTasks:buildDailyTasks(approved)}}))
  setNotice('Brief approved. A unique project reference has been generated and the first work plan is ready.')
 }
 function requestChanges(id:string){
  setProjects(old=>old.map(p=>{if(p.id!==id)return p;const now=new Date().toISOString();return recordBriefVersion({...p,status:'Changes requested',clientApproved:false,updatedAt:now,activity:[...(p.activity||[]),{id:crypto.randomUUID(),at:now,actor:'Client' as const,message:'Requested changes to the proposed brief'}]},'Client','Client requested a scope revision')}))
  setNotice('Changes requested. The freelancer can revise and resend the brief.')
 }
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1800)}catch{setError('Clipboard permission unavailable. Please select and copy the text manually.')}}
 async function createInvitation(project:Project){
  if(!supabase||!cloud.session)return
  const email=inviteEmail.trim().toLowerCase()
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError('Enter a valid collaborator email address.');return}
  setInviteBusy(true);setError('');setInviteLink('')
  try{
   const appUrl=new URL(import.meta.env.BASE_URL,window.location.href).toString()
   const {data,error}=await supabase.functions.invoke('create-project-invitation',{body:{projectId:project.id,email,role:inviteAccessRole,appUrl}})
   if(error)throw error
   if(!data?.url)throw new Error('The invitation service returned no link.')
   setInviteLink(data.url)
   const {error:emailError}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:data.url,shouldCreateUser:true}})
   if(emailError){
    setNotice(`Invitation link created for ${email}, but the email could not be sent. Copy the link below and send it manually.`)
    setError(emailError.message)
    return
   }
   setNotice(`Invitation email sent to ${email}. Ask them to open it and sign in with that address; the project will appear in their Freelancer workspace. The invitation expires in 7 days.`)
  }catch(error){setError(error instanceof Error?error.message:'Could not create or send the invitation. Try again.')}finally{setInviteBusy(false)}
 }
 function downloadTrackingKey(project:Project){if(!project.token)return;const trackingUrl=new URL(import.meta.env.BASE_URL,window.location.href);trackingUrl.searchParams.set('track',project.token);trackingUrl.searchParams.set('theme',theme||'dark');const contents=['BRIEFREADY — PROJECT TRACKING KEY',`Project: ${project.title}`,`Tracking key: ${project.token}`,'',`Open tracking page: ${trackingUrl.toString()}`].join('\n');const file=new Blob([contents],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(file);const link=document.createElement('a');link.href=url;link.download=`briefready-${project.token.toLowerCase()}-tracking-key.txt`;document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
 const clientProjects=cloudMode?visibleProjects:visibleProjects.filter(p=>p.clientName.toLowerCase()===clientName.toLowerCase() || (clientEmail && p.clientEmail.toLowerCase()===clientEmail.toLowerCase()))
 const activeBrief=active&&brief
 const statusClass=(s:string)=>s==='Approved'?'approved':s==='Brief in review'||s==='Client answers received'?'review':s==='Changes requested'?'changes':'submitted'
 if(showLearn)return <div className="app learn-page" data-theme={theme||undefined}><header className="topbar"><a className="brand" href="#" onClick={e=>{e.preventDefault();setShowLearn(false)}}><span className="brandicon">B</span> brief<span>ready</span></a><div className="topbar-actions"><div className="topnote"><span className="live-dot"></span> BRIEFREADY TODAY</div><button className="secondary small learn-back" onClick={()=>setShowLearn(false)}>Back to workspace</button></div></header><main className="wrap"><section className="intro learn-hero"><div className="eyebrow"><Sparkles size={14}/> FROM UNCLEAR REQUEST TO SHARED PLAN</div><h1>From first request to a shared delivery plan.</h1><p>BriefReady is a shared workspace where a client request becomes a clarified brief, an approved scope, and a trackable delivery plan. Clients and freelancers can work from different devices when cloud storage is connected.</p><button className="generate" onClick={()=>{setShowLearn(false);setRole('client')}}>Start with a project request <ArrowRight size={15}/></button></section><section className="learn-story"><article className="learn-story-card"><span className="learn-kicker">THE CHALLENGE</span><h2>Small misunderstandings can grow into project delays.</h2><p>A client may have a clear idea in mind but describe it in a few quick messages. Words like “soon,” “modern,” or “make it simple” can mean different things to each person. Scope, deadlines, deliverables, and responsibilities can be missed at the start.</p></article><article className="learn-story-card learn-idea-card"><span className="learn-kicker">THE IDEA</span><h2>Keep the original request, decisions, and delivery plan together.</h2><p>The freelancer can turn an unclear request into confirmed requirements, open questions, missing decisions, deliverables, an estimate, and payment terms. The client answers questions, requests revisions or approves the brief. Approval creates a tracking key and starts the project plan.</p></article></section><section className="learn-workflow"><div className="learn-section-heading"><div className="eyebrow left">HOW IT WORKS</div><h2>One shared path from request to delivery</h2><p>Each step keeps the client and freelancer aligned on the same project details.</p></div><div className="learn-steps"><article className="learn-step"><span>01</span><h3>Capture the request</h3><p>The client explains the project in their own words and sets an expected time period or preferred delivery date.</p></article><article className="learn-step"><span>02</span><h3>Clarify the scope</h3><p>The freelancer shapes an editable brief with confirmed requirements, unclear points, missing decisions, deliverables, and questions.</p></article><article className="learn-step"><span>03</span><h3>Confirm together</h3><p>The client answers scope questions, reviews the proposed deliverables and terms, requests changes if needed, and approves when the brief is accurate. Approval creates a project tracking key.</p></article><article className="learn-step"><span>04</span><h3>Plan and track</h3><p>After approval, the freelancer manages tasks, milestone estimates, dependencies, capacity, and review time. The client uses the tracking key to check milestone status, expected delivery, and recent project activity.</p></article></div></section><section className="learn-audience"><div><div className="eyebrow left">FOR CLIENTS</div><h2>Know what is included and what happens next.</h2><p>Submit the request, answer questions, review scope and payment terms, ask for revisions or approve, then keep the tracking key to follow milestones and project updates.</p></div><div><div className="eyebrow left">FOR FREELANCERS</div><h2>Start with a clearer scope and an editable schedule.</h2><p>Review incoming requests and client answers, maintain brief versions and unresolved scope items, propose delivery and payment terms, and manage approved tasks and milestones from the freelancer dashboard.</p></div></section><section className="learn-principles"><div className="learn-section-heading"><div className="eyebrow left">PRODUCT PRINCIPLES</div><h2>Clarity before productivity.</h2><p>BriefReady joins the decisions that often get lost between a first message and the first day of work.</p></div><div className="principle-grid"><article><span>01 · EVIDENCE</span><h3>Keep the source in view</h3><p>The app keeps the original wording beside confirmed requirements, vague points, missing decisions, client answers, and unresolved scope conflicts. Starter checks are rule-based and should be reviewed by the freelancer.</p></article><article><span>02 · AGREEMENT</span><h3>Human approval comes first</h3><p>The freelancer proposes scope, a delivery estimate, and payment terms. The client can request changes or approve before the work plan is treated as agreed.</p></article><article><span>03 · VISIBILITY</span><h3>Give each role the right view</h3><p>Freelancers manage the detailed schedule and task status. Clients follow approved terms, public milestones, and project updates.</p></article><article><span>04 · PLANNING</span><h3>Turn the deadline into steps</h3><p>After approval, the freelancer can shape a daily task plan using deliverables, effort estimates, dates, and milestone progress.</p></article></div><div className="learn-audience concept-audience"><div><div className="eyebrow left">DESIGNED FOR</div><h2>Private projects for clients and freelancers.</h2><p>With Supabase connected, a project owner can invite a client or freelancer by email. The invited person signs in with that address to access the shared project on another device. Invitations expire after seven days; a link is available to copy if email delivery fails.</p></div><div><div className="eyebrow left">CURRENT FEATURES + NEXT STEPS</div><h2>What works now, and what can grow next.</h2><p><b>Available now:</b> request intake, client questions and answers, editable brief versions, revision and approval flow, tracking keys, private invited project access, and a delivery planner with tasks, dependencies, estimates, and activity history. <b>Possible next steps:</b> real-time updates, project email notifications, PDF export, and reporting.</p></div></div><div className="architecture-note"><b>Current technical setup</b><span>React + TypeScript · Supabase Auth · PostgreSQL with row-level security · Edge Functions · GitHub Pages</span><small>{cloudMode?'Cloud build: Supabase sign-in and shared project storage with role-based database policies and server functions for project access and invitations.':'Local build: Supabase is not configured, so project data stays in this browser and does not sync across devices.'}</small></div></section><section className="learn-outcome"><ShieldCheck size={22}/><div><h2>A clearer start for both sides.</h2><p>BriefReady is designed to reduce avoidable confusion, make approval visible, and keep the agreed scope and schedule easy to revisit.</p></div><button className="primary small" onClick={()=>{setShowLearn(false);setRole('client')}}>Open the workspace <ArrowRight size={14}/></button></section><p className="learn-demo-note">{cloudMode?'Shared workspace data is stored in Supabase and limited to project members. Invitation links expire after seven days and must be accepted from the invited email account.':'Supabase is not configured in this build. Projects are stored in this browser only and will not sync to another device.'}</p><footer><div className="footbrand">B<span>R</span></div><p>BRIEFREADY · UNDERSTAND. AGREE. PLAN. DELIVER.</p><span>PRODUCT OVERVIEW</span></footer></main></div>
 if(!theme||!projectsLoaded)return <div className="theme-gate"><div className="theme-gate-card"><a className="brand theme-gate-brand" href="#"><span className="brandicon">B</span> brief<span>ready</span></a><div className="eyebrow"><Sparkles size={14}/> YOUR WORKSPACE, YOUR WAY</div><h1>Choose your theme</h1><p>Pick a look for BriefReady before opening your workspace.</p><div className="theme-choices"><button className="theme-choice light-choice" onClick={()=>setTheme('light')}><span className="theme-preview light-preview"><Sun size={24}/></span><b>Light theme</b><small>Bright, warm, and easy to scan</small></button><button className="theme-choice dark-choice" onClick={()=>setTheme('dark')}><span className="theme-preview dark-preview"><Moon size={24}/></span><b>Dark theme</b><small>Soft contrast for a darker workspace</small></button></div><button className="learn-gate-link" onClick={()=>setShowLearn(true)}><BookOpen size={14}/> What does BriefReady do?</button></div></div>
 if(trackingToken){const project=projects.find(p=>p.token===trackingToken)||null;const milestones=project?[...project.milestones].sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')):[];const completed=milestones.filter(m=>m.status==='Complete').length;const progress=milestones.length?Math.round(completed/milestones.length*100):0;return <div className="app order-tracking-page" data-theme={theme}><header className="topbar"><a className="brand" href={new URL(import.meta.env.BASE_URL, window.location.href).toString()}><span className="brandicon">B</span> brief<span>ready</span></a><div className="topbar-actions"><div className="topnote"><span className="live-dot"></span> PROJECT PROGRESS</div><button className="theme-toggle" type="button" onClick={()=>setTheme(theme==='light'?'dark':'light')}><span>{theme==='light'?<Moon size={15}/>:<Sun size={15}/>}</span>{theme==='light'?'Dark mode':'Light mode'}</button></div></header><main className="wrap"><section className="intro compact"><div className="eyebrow"><LayoutDashboard size={14}/> TRACKING KEY · {trackingToken}</div><h1>Track your <em>order.</em></h1><p>Follow the project milestones and see the latest progress from your freelancer.</p></section>{project?<section className="workspace order-tracking-card"><div className="sectiontop"><div><div className="eyebrow left">PROJECT · {project.title}</div><h2>{project.title}</h2><p>Requested by {project.clientName} · {project.timelinePeriod}{project.targetDate?' · Due '+new Date(project.targetDate+'T12:00:00').toLocaleDateString():''}</p></div><span className={`status ${project.status==='Approved'?'approved':'review'}`}>{project.status}</span></div><div className="order-progress-summary"><div><small>OVERALL PROGRESS</small><b>{progress}%</b></div><div><small>MILESTONES COMPLETE</small><b>{completed} of {milestones.length}</b></div><div><small>EXPECTED DELIVERY</small><b>{project.targetDate?new Date(project.targetDate+'T12:00:00').toLocaleDateString():'Flexible'}</b></div></div><div className="progress-track order-progress-track"><span style={{width:progress+'%'}}/></div><div className="order-milestones">{milestones.map((m,i)=><article className="order-milestone" key={m.id}><span className={'milestone-index '+(m.status==='Complete'?'done':m.status==='In progress'?'current':'')}>{m.status==='Complete'?<Check size={14}/>:String(i+1).padStart(2,'0')}</span><div><b>{m.title}</b><small>{m.dueDate?new Date(m.dueDate+'T12:00:00').toLocaleDateString():'Date to be confirmed'}</small></div><span className={'order-status '+(m.status==='Complete'?'complete':m.status==='In progress'?'inprogress':'planned')}>{m.status}</span></article>)}</div><div className="tracking-activity"><div className="section-label"><RefreshCw size={14}/> RECENT PROJECT UPDATES</div>{(project.activity||[]).slice(-6).reverse().map(ev=><div className="activity-line" key={ev.id}><b>{ev.actor}</b><span>{ev.message}</span><small>{new Date(ev.at).toLocaleString()}</small></div>)}</div><div className="order-keyline"><ShieldCheck size={15}/> Tracking key <strong>{project.token}</strong></div><p className="order-data-note">{cloudMode?'Progress is loaded from your private shared workspace.':'Progress is shown from this browser’s saved project data.'}</p></section>:<section className="workspace"><div className="empty"><h2>Tracking key not found</h2><p>This account does not have access to a project with that key. Sign in with an invited project account or check the tracking key.</p><strong>{trackingToken}</strong></div></section>}<div className="order-page-actions"><button className="secondary" onClick={()=>window.close()}>Close progress window</button><a className="textbtn" href={new URL(import.meta.env.BASE_URL, window.location.href).toString()}>Back to BriefReady</a></div><footer><div className="footbrand">B<span>R</span></div><p>BRIEFREADY · PROJECT PROGRESS</p><span>TRACKING KEY · {trackingToken}</span></footer></main></div>}
 return <div className={`app${reviewWindow?' review-window':''}`} data-theme={theme}>
  <header className="topbar"><a className="brand" href={new URL(import.meta.env.BASE_URL, window.location.href).toString()}><span className="brandicon">B</span> brief<span>ready</span></a><div className="topbar-actions"><div className="topnote"><span className="live-dot"></span> PROJECT CLARITY WORKSPACE</div>{!cloudMode&&<span className="demo-mode-label">{cloud.demoMode?'LOCAL DEMO':'LOCAL MODE'} · THIS BROWSER</span>}{cloudMode&&<span className="account-email">{cloud.session?.user.email}</span>}<button className="learn-nav" onClick={()=>setShowLearn(true)}><BookOpen size={14}/> What it does</button><button className="theme-toggle" type="button" onClick={()=>setTheme(theme==='light'?'dark':'light')} aria-label={`Switch to ${theme==='light'?'dark':'light'} mode`} aria-pressed={theme==='dark'}><span>{theme==='light'?<Moon size={15}/>:<Sun size={15}/>}</span>{theme==='light'?'Dark mode':'Light mode'}</button>{cloudMode&&<AccountButton signOut={cloud.signOut}/>}{cloud.demoMode&&<button className="secondary small" onClick={cloud.exitDemo}>Exit demo</button>}</div></header>
  <main className="wrap">
   <section className="intro compact"><div className="eyebrow"><Sparkles size={14}/> FROM CLIENT REQUEST TO CONFIRMED SCOPE</div><h1>One clear brief.<br/><em>Two sides in sync.</em></h1><p>Clients submit requests. Freelancers clarify scope and prepare a brief, estimate, payment terms, and milestones. Clients answer questions, request changes or approve, then track progress with a project key.</p></section>
   <div className="rolebar"><div className="rolelabel">VIEW AS</div><button className={role==='client'?'role active':'role'} onClick={()=>{setRole('client');setNotice('')}}><UserRound size={16}/> Client</button><button className={role==='freelancer'?'role active':'role'} onClick={()=>{setRole('freelancer');setNotice('')}}><BriefcaseBusiness size={16}/> Freelancer</button><span className="demo-hint">{cloudMode?'Your projects and projects shared with you.':'Demo role switch · same browser'}</span></div>
   {notice&&<div className="successnotice"><CheckCircleIcon/> {notice}</div>}
   {error&&<div className="error">{error}</div>}
   {(sendPhase==='storm'||sendPhase==='flying')&&<div className={`send-flight-layer ${sendPhase==='storm'?'storm-phase':'flight-phase'}`} style={{'--flight-x':flightStart.x+'px','--flight-y':flightStart.y+'px','--flight-p25-x':flightCurve.p25.x+'px','--flight-p25-y':flightCurve.p25.y+'px','--flight-p50-x':flightCurve.p50.x+'px','--flight-p50-y':flightCurve.p50.y+'px','--flight-p75-x':flightCurve.p75.x+'px','--flight-p75-y':flightCurve.p75.y+'px','--flight-end-x':flightCurve.end.x+'px','--flight-end-y':flightCurve.end.y+'px'} as React.CSSProperties} aria-hidden="true"><div className="storm-scene"><span className="storm-cloud cloud-one"/><span className="storm-cloud cloud-two"/><span className="storm-rain"/><span className="storm-bolt"/></div>{sendPhase==='flying'&&<><span className="flight-streak"/><div className="flying-envelope"><span className="envelope-letter"/><span className="envelope-side envelope-side-left"/><span className="envelope-side envelope-side-right"/><span className="envelope-flap"/><span className="envelope-front"/></div></>}</div>}
   {sendPhase==='sent'&&<div className="delivery-popup" role="status" aria-live="polite"><span className="delivery-spark spark-left">✦</span><span className="delivery-spark spark-right">✧</span><span className="delivery-seal"><CheckCheck size={22}/></span><span className="delivery-kicker">DELIVERED</span><strong>Request sent</strong><small>Your freelancer can review it now.</small></div>}
   {role==='client'?<section className="workspace">
    <div className="sectiontop"><div><div className="eyebrow left">CLIENT WORKSPACE</div><h2>Submit a project request</h2><p>Tell the freelancer what you need. They can clarify missing details and return a brief with deliverables, delivery estimate, and payment terms for you to review.</p></div><span className="step">01</span></div>
    <div className="formgrid"><label>Project name<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Clothing brand website"/></label><label>Your name<input value={clientName} onChange={e=>setClientName(e.target.value)} placeholder="Your name"/></label><label className="full">Email <span className="optional">Optional for this demo</span><input type="email" value={clientEmail} onChange={e=>setClientEmail(e.target.value)} placeholder="you@example.com"/></label><label>Expected time period<select value={timelinePeriod} onChange={e=>setTimelinePeriod(e.target.value as TimelinePeriod)}><option>Under 2 weeks</option><option>2–4 weeks</option><option>1–2 months</option><option>Specific date</option><option>Flexible</option></select></label>{timelinePeriod==='Specific date'&&<label>Preferred delivery date<input type="date" value={targetDate} onChange={e=>setTargetDate(e.target.value)}/></label>}<label className="full">Original project request<textarea rows={6} value={request} onChange={e=>setRequest(e.target.value)} placeholder="Describe what you need in your own words..."/></label></div>
    <div className="formactions"><button className="textbtn" onClick={()=>{setRequest(sample);setTimelinePeriod('2–4 weeks')}}>Load sample request</button><button className="generate" onClick={createRequest} disabled={sendPhase!=='idle'}><Send size={16}/> Submit request to freelancer <ArrowRight size={15}/></button></div>
    <div className="sectiontop listtop"><div><h3>Your submitted projects</h3><p>Answer questions, request changes or approve the brief, then follow delivery progress.</p></div><span className="count">{clientProjects.length} PROJECTS</span></div>
    {clientProjects.length===0?<div className="empty">Your submitted requests will appear here.</div>:<div className="projectlist">{clientProjects.map(p=><article className="projectrow" key={p.id}><div className="projectmain"><b>{p.title}</b><small>Updated {new Date(p.updatedAt).toLocaleString()}</small><span className={`status ${statusClass(p.status)}`}>{p.status}</span>{p.status==='Approved'&&<small>Timeline: {p.timelinePeriod}{p.targetDate?` · Due ${new Date(p.targetDate+'T12:00:00').toLocaleDateString()}`:''}</small>}{p.token&&<div className="tokenline"><ShieldCheck size={14}/> Project reference: <strong>{p.token}</strong><button onClick={()=>copy(p.token!)}><Copy size={13}/></button><button title="Download tracking key" aria-label={`Download tracking key for ${p.title}`} onClick={()=>downloadTrackingKey(p)}><Download size={13}/></button></div>}</div><div className="rowactions"><button className={p.status==='Request submitted'||p.status==='Brief in review'?'primary small':'secondary small'} onClick={()=>openReviewWindow(p)}>{p.status==='Brief in review'?'Review brief':p.status==='Request submitted'?'Answer questions':'Open project'}</button>{p.status==='Client answers received'&&<span className="muted">Answers sent · waiting for freelancer</span>}{p.status==='Changes requested'&&<span className="muted">Waiting for revised brief</span>}{p.status==='Approved'&&<button className="primary small" onClick={()=>openProgressWindow(p)}><LayoutDashboard size={14}/> Track your order</button>}</div></article>)}</div>}
    <div className="token-lookup"><div><h3>Look up a project reference</h3><p>Enter a project token to view its current status.</p></div><div className="lookupcontrols"><input value={tokenInput} onChange={e=>setTokenInput(e.target.value.toUpperCase())} placeholder="BR-2026-ABCDE"/><button className="secondary" onClick={()=>{const found=visibleProjects.find(p=>p.token===tokenInput.trim().toUpperCase());setTokenResult(found||null);if(!found)setError('No approved project found for that reference.')}}>Find project</button></div>{tokenResult&&<div className="lookupresult"><b>{tokenResult.title}</b><span className={`status ${statusClass(tokenResult.status)}`}>{tokenResult.status}</span><small>{tokenResult.token}</small></div>}</div>
   </section>:<section className="workspace">
    <div className="sectiontop"><div><div className="eyebrow left">FREELANCER WORKSPACE</div><h2>Project request dashboard</h2><p>Review requests and client answers, prepare a versioned brief with scope and terms, then plan milestones and update progress from the freelancer dashboard.</p></div><span className="step"><LayoutDashboard size={18}/></span></div>
    <div className="stats"><div><small>INCOMING REQUESTS</small><b>{pending.length}</b></div><div><small>AWAITING CLIENT</small><b>{review.length}</b></div><div><small>APPROVED PROJECTS</small><b>{approved.length}</b></div><div><small>TOTAL PROJECTS</small><b>{visibleProjects.length}</b></div></div>
    <div className="sectiontop listtop"><div><h3>Approved project timelines</h3><p>After brief approval, adjust the editable daily task plan and public milestones to the agreed delivery period.</p></div><span className="count">{approved.length} ACTIVE</span></div>
    {approved.length===0?<div className="empty">Approved projects will appear here with an editable timeline.</div>:<div className="timeline-dash">{approved.map(p=>{const sorted=[...p.milestones].sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));const done=p.milestones.filter(m=>m.status==='Complete').length;return <article className="timeline-card" key={p.id}><div className="timeline-card-head"><div><b>{p.title}</b><small>{p.clientName} · {p.timelinePeriod}{p.targetDate?' · Due '+new Date(p.targetDate+'T12:00:00').toLocaleDateString():''}</small></div><span className="count">{done}/{p.milestones.length} DONE</span></div><div className="progress-track"><span style={{width:(p.milestones.length?done/p.milestones.length*100:0)+'%'}}/></div><ol>{sorted.slice(0,3).map(m=><li key={m.id}><span className={'milestone-dot '+(m.status==='Complete'?'done':m.status==='In progress'?'current':'')}/><span>{m.title}</span><small>{m.dueDate?new Date(m.dueDate+'T12:00:00').toLocaleDateString():m.status}</small></li>)}</ol><button className="secondary small" onClick={()=>openTimeline(p.id)}>Manage timeline <ArrowRight size={14}/></button></article>})}</div>}
    <div className="sectiontop listtop"><div><h3>All client projects</h3><p>Open a request to review client answers, resolve follow-ups, propose delivery and payment terms, and send the brief for approval.</p></div><span className="count">{visibleProjects.length} TOTAL</span></div>
    {visibleProjects.length===0?<div className="empty">No projects are shared with this freelancer account yet. Ask the project owner to email a private invitation, then open the sign-in email using the invited address.</div>:<div className="projectlist">{visibleProjects.map(p=><article className="projectrow" key={p.id}><div className="projectmain"><b>{p.title}</b><small>Client: {p.clientName} · {p.clientEmail||'No email supplied'}</small><span className={`status ${statusClass(p.status)}`}>{p.status}</span>{p.token&&<div className="tokenline"><ShieldCheck size={14}/> {p.token}</div>}</div><div className="rowactions"><>{p.status==='Approved'&&<button className="primary small" onClick={()=>openTimeline(p.id)}><LayoutDashboard size={14}/> Timeline</button>}<button className="secondary small" onClick={()=>openReviewWindow(p)}>{p.status==='Request submitted'||p.status==='Changes requested'||p.status==='Client answers received'?'Prepare brief':'View brief'}</button></></div></article>)}</div>}
   </section>}
   {active&&brief&&<section className="workspace briefworkspace">
    <div className="sectiontop"><div><div className="eyebrow left">PROJECT BRIEF · {active.title}</div><h2>{role==='freelancer'?'Review and edit the brief':'Review freelancer’s brief'}</h2><p>Original client wording is retained. Confirm every item before approval.</p></div><button className="textbtn" onClick={()=>{if(reviewWindow){window.close();return}setActiveId('');setBrief(null)}}>{reviewWindow?'Close window ×':'Close ×'}</button></div>
    <div className="source-card"><div className="section-label"><FileText size={15}/> ORIGINAL CLIENT REQUEST <span>VERBATIM</span></div><blockquote>{active.originalRequest}</blockquote></div>
    <section className="history-panel"><div className="section-label"><BookOpen size={15}/> BRIEF HISTORY <span>{active.briefHistory.length} SAVED VERSIONS</span></div><p>Review previous scope decisions, client answers, estimates, and unresolved conflicts.</p>
     <label className="scope-conflicts">Unresolved or conflicting scope<textarea rows={3} value={(active.scopeConflicts||[]).join('\n')} onChange={e=>updateScopeConflicts(active.id,e.target.value)} onBlur={()=>commitScopeConflicts(active.id)} placeholder="One issue per line, e.g. Client asked for 5 pages; estimate covers 3."/></label>
     {active.briefHistory.length>0?<div className="history-layout"><div className="history-list">{[...active.briefHistory].reverse().map(version=><button type="button" className={'history-entry '+(historyCompareVersion===version.version?'selected':'')} key={version.id} onClick={()=>setHistoryCompareVersion(version.version)}><b>Version {version.version}</b><span>{version.action}</span><small>{version.actor} · {new Date(version.at).toLocaleString()}</small></button>)}</div><div className="history-diff"><b>{selectedHistory?'Changes since version '+selectedHistory.version:'Choose a version to compare with the current brief'}</b>{selectedHistory&&comparedHistory.length===0&&<p>No differences from the current brief.</p>}{comparedHistory.map(change=><article key={change.label}><strong>{change.label}</strong><div><small>Before</small><pre>{change.before}</pre></div><div><small>Current</small><pre>{change.after}</pre></div></article>)}</div></div>:<div className="empty">A history snapshot will be saved when the brief is first submitted.</div>}
    </section>
    {cloudMode&&role==='client'&&cloudOwners[active.id]===cloudUserId&&<section className="collaborator-panel"><div className="section-label"><ShieldCheck size={15}/> PRIVATE PROJECT ACCESS <span>OWNER CONTROLS</span></div><p>Email a private project invitation. The freelancer must open the sign-in email using the invited address; the invitation expires after seven days.</p><div className="invite-row"><label>Participant email<input type="email" autoComplete="email" value={inviteEmail} onChange={event=>setInviteEmail(event.target.value)} placeholder="name@example.com"/></label><label>Project role<select value={inviteAccessRole} onChange={event=>{setInviteAccessRole(event.target.value as 'client'|'freelancer');setInviteLink('')}}><option value="client">Client</option><option value="freelancer">Freelancer</option></select></label><button className="generate" disabled={inviteBusy||!cloudSavedIds[active.id]} onClick={()=>void createInvitation(active)}>{inviteBusy?'Sending invite…':cloudSavedIds[active.id]?'Email freelancer invite':'Saving project…'} <ArrowRight size={14}/></button></div>{inviteLink&&<div className="invite-link"><label>Private invitation link<input readOnly value={inviteLink}/></label><button className="secondary small" onClick={()=>void copy(inviteLink)}><Copy size={14}/> Copy link</button></div>}</section>}
    {role==='client'&&active.status!=='Approved'&&<div className="answer-panel"><div className="section-label"><HelpCircle size={15}/> PROJECT QUESTIONS <span>YOUR ANSWERS HELP LOCK THE SCOPE</span></div><p>Answer what you can. Leave anything undecided blank; the freelancer can follow up before sending the approval brief.</p>{active.followUpQuestions.length>0&&<div className="followup-note"><b>Follow-up needed</b><ul>{active.followUpQuestions.map((q,i)=><li key={i}>{q}</li>)}</ul></div>}<div className="question-list">{active.questionnaire.map((q,i)=><label key={q}><span>{String(i+1).padStart(2,'0')} · {q}</span><textarea rows={2} value={active.clientAnswers[q]||''} onChange={e=>answerQuestion(active.id,q,e.target.value)} placeholder="Your answer (optional)"/></label>)}{active.followUpQuestions.map((q,i)=><label key={'follow-'+i}><span>FOLLOW-UP · {q}</span><textarea rows={2} value={active.clientAnswers[q]||''} onChange={e=>answerQuestion(active.id,q,e.target.value)} placeholder="Clarify this detail"/></label>)}</div>{(active.status==='Request submitted'||active.status==='Brief in review'||active.status==='Client answers received')&&<button className="generate" onClick={()=>submitAnswers(active)}><Send size={15}/> Send answers to freelancer <ArrowRight size={14}/></button>}</div>}
    <div className="commercial-terms"><div className="section-label"><ShieldCheck size={15}/> DELIVERY & PAYMENT TERMS <span>{role==='freelancer'?'PROPOSAL REQUIRED':'FREELANCER PROPOSAL'}</span></div>{role==='freelancer'?<div className="formgrid"><label>Estimated delivery<input value={active.freelancerEstimate} onChange={e=>editCommercial(active.id,'freelancerEstimate',e.target.value)} placeholder="e.g. 3 weeks after kickoff"/></label><label className="full">Payment terms<textarea rows={3} value={active.paymentTerms} onChange={e=>editCommercial(active.id,'paymentTerms',e.target.value)} placeholder="e.g. 30% advance to begin, 40% after design approval, 30% on final handover"/></label></div>:<div className="terms-view"><p><b>Estimated delivery:</b> {active.freelancerEstimate||'Freelancer proposal pending'}</p><p><b>Payment terms:</b> {active.paymentTerms||'Freelancer proposal pending'}</p></div>}</div>
    <div className="analysis-grid">
     <div className="result-card"><div className="section-label"><span className="dot green"></span> CONFIRMED REQUIREMENTS</div><textarea disabled={role==='client'} value={brief.confirmed} onChange={e=>updateBrief('confirmed',e.target.value)} rows={5}/></div>
     <div className="result-card"><div className="section-label"><span className="dot amber"></span> UNCLEAR REQUIREMENTS</div><textarea disabled={role==='client'} value={brief.unclear} onChange={e=>updateBrief('unclear',e.target.value)} rows={5}/></div>
     <div className="result-card"><div className="section-label"><span className="dot red"></span> MISSING DECISIONS</div><textarea disabled={role==='client'} value={brief.missing} onChange={e=>updateBrief('missing',e.target.value)} rows={5}/></div>
     <div className="result-card"><div className="section-label"><ListChecks size={15}/> DELIVERABLES CHECKLIST</div><div className="checklist">{brief.deliverables.map((item,i)=><label className="checkrow" key={i}><input type="checkbox" disabled={role==='client'} checked={!!checked[i]} onChange={e=>setChecked(old=>{const n=[...old];n[i]=e.target.checked;return n})}/><input className="checktext" disabled={role==='client'} value={item} onChange={e=>updateBrief('deliverables',brief.deliverables.map((x,j)=>j===i?e.target.value:x))}/></label>)}</div>{role==='freelancer'&&<button className="addline" onClick={()=>updateBrief('deliverables',[...brief.deliverables,'New deliverable'])}>+ Add deliverable</button>}</div>
     <div className="result-card questions"><div className="section-label"><HelpCircle size={15}/> QUESTIONS FOR THE CLIENT</div><textarea disabled={role==='client'} value={brief.questions} onChange={e=>updateBrief('questions',e.target.value)} rows={5}/>{role==='freelancer'&&<button className="addline" onClick={addQuestionPrompts}>+ Add missing question prompts</button>}</div>
    </div>
    {role==='freelancer'&&<div className="formactions"><button className="secondary" onClick={()=>copy(briefText({...active,brief}))}><Clipboard size={15}/> Copy brief</button><button className="generate" onClick={saveAndSend}><Send size={15}/> Save & send to client <ArrowRight size={15}/></button></div>}
    {role==='client'&&active.status==='Brief in review'&&<div className="approvalbar"><div><b>Does this brief accurately describe your project?</b><small>Approve only when the scope and deliverables are correct.</small></div><div className="approvalbuttons"><button className="secondary" onClick={()=>requestChanges(active.id)}><RefreshCw size={15}/> Request changes</button><button className="generate" onClick={()=>approve(active.id)}><Check size={16}/> Approve brief</button></div></div>}
    {role==='client'&&active.status==='Approved'&&<div className="approvedpanel"><ShieldCheck size={20}/><div><b>Brief approved · Project reference created</b><small>Keep this reference for project tracking: <strong>{active.token}</strong></small></div><button className="secondary small" onClick={()=>copy(active.token||'')}><Copy size={14}/> Copy token</button><button className="secondary small" onClick={()=>downloadTrackingKey(active)}><Download size={14}/> Download tracking key</button><button className="primary small" onClick={()=>openProgressWindow(active)}><LayoutDashboard size={14}/> Track your order</button></div>}
    {role==='client'&&active.status!=='Brief in review'&&active.status!=='Approved'&&<div className="notice">This project is currently: {active.status}. The freelancer will send the brief for your confirmation.</div>}
   </section>}
   {showTimeline&&active&&active.status==='Approved'&&<section className="workspace timeline-workspace"><div className="sectiontop"><div><div className="eyebrow left">PROJECT TIMELINE · {active.title}</div><h2>Track your request</h2><p>{role==='freelancer'?'Update the schedule and keep the client’s expected time period in view.':'See the agreed milestones and current project progress.'}</p></div><button className="textbtn" onClick={()=>setShowTimeline(false)}>Close ×</button></div><div className="timeline-summary"><div><small>REQUESTED TIME PERIOD</small><b>{active.timelinePeriod}</b></div><div><small>EXPECTED DELIVERY</small><b>{active.targetDate?new Date(active.targetDate+'T12:00:00').toLocaleDateString():'Flexible schedule'}</b></div><div><small>PROJECTED FINISH</small><b>{plannerEstimate?.finish?new Date(plannerEstimate.finish+'T12:00:00').toLocaleDateString():'Not scheduled'}</b></div><div><small>PROGRESS</small><b>{active.milestones.length?Math.round(active.milestones.filter(m=>m.status==='Complete').length/active.milestones.length*100):0}%</b></div></div>
    {role==='freelancer'&&<div className="planner-settings"><label>Freelancer availability (hours/week)<input type="number" min="1" max="80" step="1" value={active.freelancerHoursPerWeek} onChange={e=>updateSchedule(active.id,{freelancerHoursPerWeek:Math.max(1,Math.min(80,Number(e.target.value)||1))})}/></label><label>Client review time (business days)<input type="number" min="0" max="30" step="1" value={active.clientReviewDays} onChange={e=>updateSchedule(active.id,{clientReviewDays:Math.max(0,Math.min(30,Number(e.target.value)||0))})}/></label><p>Planner uses each milestone’s work estimate, dependencies, your weekly capacity, and review time after dependent work.</p></div>}
    {plannerEstimate?.cycleDetected&&<div className="notice warning">Milestone dependencies contain a cycle. Remove the loop before relying on the projected finish.</div>}
    {plannerEstimate?.finish&&active.targetDate&&plannerEstimate.finish>active.targetDate&&<div className="notice warning">Current estimates project completion after the agreed target date. Update estimates or move the target date and share the revised schedule.</div>}
    {active.activity?.length>0&&<div className="shared-updates"><b>Shared project updates</b>{[...active.activity].reverse().slice(0,8).map(event=><p key={event.id}><span>{event.actor}</span> · {event.message}<small>{new Date(event.at).toLocaleString()}</small></p>)}</div>}{role==='freelancer'&&<div className="timeline-controls"><label>Time period<select value={active.timelinePeriod} onChange={e=>updateSchedule(active.id,{timelinePeriod:e.target.value as TimelinePeriod,targetDate:e.target.value==='Specific date'?active.targetDate:''})}><option>Under 2 weeks</option><option>2–4 weeks</option><option>1–2 months</option><option>Specific date</option><option>Flexible</option></select></label>{active.timelinePeriod==='Specific date'&&<label>Target date<input type="date" value={active.targetDate} onChange={e=>updateSchedule(active.id,{targetDate:e.target.value})}/></label>}<button className="secondary small" onClick={()=>reorganizeTimeline(active)}><RefreshCw size={14}/> Auto-schedule from estimates</button></div>}<div className="milestone-list">{[...active.milestones].sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).map((m,i)=><article className="milestone-row" key={m.id}><span className={`milestone-index ${m.status==='Complete'?'done':m.status==='In progress'?'current':''}`}>{m.status==='Complete'?<Check size={14}/>:String(i+1).padStart(2,'0')}</span><div className="milestone-fields"><input aria-label="Milestone name" value={m.title} disabled={role!=='freelancer'} onChange={e=>updateMilestone(active.id,m.id,{title:e.target.value})}/><input aria-label="Milestone due date" type="date" value={m.dueDate} disabled={role!=='freelancer'} onChange={e=>updateMilestone(active.id,m.id,{dueDate:e.target.value})}/><input aria-label="Estimated work hours" type="number" min="0.5" max="5000" step="0.5" value={m.estimateHours} disabled={role!=='freelancer'} onChange={e=>updateMilestone(active.id,m.id,{estimateHours:Math.max(.5,Math.min(5000,Number(e.target.value)||.5))})}/><select aria-label="Depends on milestone" multiple size={Math.min(3,Math.max(1,active.milestones.length-1))} disabled={role!=='freelancer'} value={m.dependsOn||[]} onChange={e=>updateMilestone(active.id,m.id,{dependsOn:Array.from(e.target.selectedOptions,option=>option.value)})}>{active.milestones.filter(other=>other.id!==m.id).map(other=><option key={other.id} value={other.id}>{other.title||'Untitled milestone'}</option>)}</select></div><select aria-label="Milestone status" value={m.status} disabled={role!=='freelancer'} onChange={e=>updateMilestone(active.id,m.id,{status:e.target.value as Milestone['status']})}><option>Planned</option><option>In progress</option><option>Complete</option></select>{role==='freelancer'&&<button className="textbtn" aria-label="Remove milestone" onClick={()=>removeMilestone(active.id,m.id)}>×</button>}</article>)}</div>{role==='freelancer'&&<button className="addline" onClick={()=>addMilestone(active.id)}>+ Add milestone</button>}<p className="planner-hint">Each milestone includes an estimated number of work hours and optional prerequisites. Choose prerequisites with Ctrl/Cmd-click; dependent dates include client review time.</p><div className="daily-plan"><div className="sectiontop"><div><div className="eyebrow left">DAILY WORK PLAN</div><h3>Tasks organized around the agreed delivery period</h3><p>First pass uses the approved deliverables and timeline. The freelancer updates estimates, dates, and real progress.</p></div>{role==='freelancer'&&<button className="secondary small" onClick={()=>setProjects(old=>old.map(p=>p.id===active.id?{...p,dailyTasks:buildDailyTasks(p),updatedAt:new Date().toISOString()}:p))}><RefreshCw size={14}/> Rebuild plan</button>}</div>{active.dailyTasks.length===0?<div className="empty">A task plan will be created after the brief is approved.</div>:active.dailyTasks.map(t=><article className="daily-task" key={t.id}><label>Task<input value={t.title} disabled={role!=='freelancer'} onChange={e=>updateDailyTask(active.id,t.id,{title:e.target.value})}/></label><label>Planned date<input type="date" value={t.plannedDate} disabled={role!=='freelancer'} onChange={e=>updateDailyTask(active.id,t.id,{plannedDate:e.target.value})}/></label><label>Hours<input type="number" min="0" step="0.5" value={t.estimateHours} disabled={role!=='freelancer'} onChange={e=>updateDailyTask(active.id,t.id,{estimateHours:Number(e.target.value)})}/></label><select value={t.status} disabled={role!=='freelancer'} onChange={e=>updateDailyTask(active.id,t.id,{status:e.target.value as DailyTask['status']})}><option>Planned</option><option>In progress</option><option>Complete</option></select></article>)}</div></section>}
   <footer><div className="footbrand">B<span>R</span></div><p>BRIEFREADY · UNDERSTAND. AGREE. PLAN. DELIVER.</p><span>ROUND 2 WORKFLOW DEMO</span></footer>
  </main>
 </div>
}
function CheckCircleIcon(){return <CheckCheck size={16}/>}
