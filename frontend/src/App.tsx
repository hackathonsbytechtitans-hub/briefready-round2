import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, CheckCheck, Clipboard, FileText, HelpCircle, ListChecks, Sparkles, WandSparkles, Send, LayoutDashboard, UserRound, BriefcaseBusiness, Copy, RefreshCw, ShieldCheck, Moon, Sun } from 'lucide-react'

type Brief = { confirmed:string; unclear:string; missing:string; deliverables:string[]; questions:string }
type Project = {
 id:string; title:string; clientName:string; clientEmail:string; originalRequest:string;
 brief:Brief; status:'Request submitted'|'Brief in review'|'Changes requested'|'Approved';
 token?:string; createdAt:string; updatedAt:string
}
const STORAGE_KEY='briefready_round2_projects_v1'
const THEME_KEY='briefready_round2_theme_v1'
const sample = "I need a modern website for my small clothing business. It should look professional and work well on phones. Customers should be able to see our products and contact us. I want it done soon, maybe in a few weeks. I have some photos but I am not sure what else you need. Please make it attractive and easy to use."

function makeDraft(source:string):Brief {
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
 const qs=["What is the exact delivery date, and are there any important milestones?","What is the budget or expected price range?","Which exact pages, features, and functions must be included?","Do you have examples or reference websites that show the style you want?","Who will provide the text, images, logo, and other content?","What will count as successful completion, and how many revision rounds are expected?"]
 return {confirmed:confirmed.join('\n'),unclear:unclear.join('\n'),missing:missing.join('\n'),deliverables,questions:qs.map((q,i)=>`${i+1}. ${q}`).join('\n')}
}
function loadProjects():Project[]{try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]')}catch{return []}}
function saveProjects(p:Project[]){localStorage.setItem(STORAGE_KEY,JSON.stringify(p))}
function makeToken(){return `BR-${new Date().getFullYear()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`}
function briefText(p:Project){return `BRIEFREADY — PROJECT BRIEF\nProject: ${p.title}\nClient: ${p.clientName}\n\nORIGINAL CLIENT REQUEST\n${p.originalRequest}\n\nCONFIRMED REQUIREMENTS\n${p.brief.confirmed}\n\nUNCLEAR REQUIREMENTS\n${p.brief.unclear}\n\nMISSING DECISIONS\n${p.brief.missing}\n\nDELIVERABLES\n${p.brief.deliverables.map(x=>`- ${x}`).join('\n')}\n\nQUESTIONS FOR THE CLIENT\n${p.brief.questions}\n\nStatus: ${p.status}${p.token?`\nProject reference: ${p.token}`:''}`}
export default function App(){
 const [role,setRole]=useState<'client'|'freelancer'>('client')
 const [theme,setTheme]=useState<'light'|'dark'>(()=>{const saved=localStorage.getItem(THEME_KEY);return saved==='dark'||saved==='light'?saved:'dark'})
 const [projects,setProjects]=useState<Project[]>(loadProjects)
 const [request,setRequest]=useState('')
 const [title,setTitle]=useState('Clothing Brand Website')
 const [clientName,setClientName]=useState('Demo Client')
 const [clientEmail,setClientEmail]=useState('')
 const [activeId,setActiveId]=useState('')
 const [brief,setBrief]=useState<Brief|null>(null)
 const [checked,setChecked]=useState<boolean[]>([])
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [tokenInput,setTokenInput]=useState('')
 const [tokenResult,setTokenResult]=useState<Project|null>(null)
 const [copied,setCopied]=useState(false)
 const [sendPhase,setSendPhase]=useState<'idle'|'storm'|'flying'|'sent'>('idle')
 const [flightStart,setFlightStart]=useState({x:0,y:0})
 const [flightCurve,setFlightCurve]=useState({p25:{x:0,y:0},p50:{x:0,y:0},p75:{x:0,y:0},end:{x:0,y:0}})
 useEffect(()=>saveProjects(projects),[projects])
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem(THEME_KEY,theme)},[theme])
 const active=projects.find(p=>p.id===activeId)||null
 const pending=projects.filter(p=>p.status==='Request submitted'||p.status==='Changes requested')
 const review=projects.filter(p=>p.status==='Brief in review')
 const approved=projects.filter(p=>p.status==='Approved')
 function createRequest(event:React.MouseEvent<HTMLButtonElement>){
  if(request.trim().length<20){setError('Please enter at least 20 characters for the client request.');return}
  if(!title.trim()||!clientName.trim()){setError('Add a project name and client name.');return}
  const p:Project={id:crypto.randomUUID(),title,clientName,clientEmail,originalRequest:request,brief:makeDraft(request),status:'Request submitted',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}
  setProjects(old=>[p,...old]);setActiveId(p.id);setBrief(p.brief);setError('');const buttonRect=event.currentTarget.getBoundingClientRect();const start={x:buttonRect.left+buttonRect.width/2,y:buttonRect.top+buttonRect.height/2};const end={x:window.innerWidth/2,y:window.innerHeight*.43};const dx=end.x-start.x,dy=end.y-start.y,arc=Math.min(155,window.innerHeight*.18);const c1={x:start.x+dx*.28,y:start.y+dy*.28-arc},c2={x:start.x+dx*.72,y:start.y+dy*.72-arc};const pointAt=(t:number)=>{const m=1-t;return{x:m*m*m*start.x+3*m*m*t*c1.x+3*m*t*t*c2.x+t*t*t*end.x-start.x,y:m*m*m*start.y+3*m*m*t*c1.y+3*m*t*t*c2.y+t*t*t*end.y-start.y}};setFlightStart(start);setFlightCurve({p25:pointAt(.25),p50:pointAt(.5),p75:pointAt(.75),end:{x:dx,y:dy}});setNotice('');setSendPhase('storm');window.setTimeout(()=>setSendPhase('flying'),3000);window.setTimeout(()=>setSendPhase('sent'),4450);window.setTimeout(()=>setSendPhase('idle'),6900)
 }
 function updateBrief<K extends keyof Brief>(key:K,value:Brief[K]){if(brief)setBrief({...brief,[key]:value})}
 function saveAndSend(){
  if(!active||!brief)return
  const updated={...active,brief,status:'Brief in review' as const,updatedAt:new Date().toISOString()}
  setProjects(old=>old.map(p=>p.id===active.id?updated:p));setNotice('Brief sent to the client for confirmation.');setActiveId(active.id)
 }
 function approve(id:string){
  setProjects(old=>old.map(p=>p.id===id?{...p,status:'Approved',token:p.token||makeToken(),updatedAt:new Date().toISOString()}:p))
  setNotice('Brief approved. A unique project reference has been generated.')
 }
 function requestChanges(id:string){
  setProjects(old=>old.map(p=>p.id===id?{...p,status:'Changes requested',updatedAt:new Date().toISOString()}:p))
  setNotice('Changes requested. The freelancer can revise and resend the brief.')
 }
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1800)}catch{setError('Clipboard permission unavailable. Please select and copy the text manually.')}}
 const clientProjects=projects.filter(p=>p.clientName.toLowerCase()===clientName.toLowerCase() || (clientEmail && p.clientEmail.toLowerCase()===clientEmail.toLowerCase()))
 const activeBrief=active&&brief
 const statusClass=(s:string)=>s==='Approved'?'approved':s==='Brief in review'?'review':s==='Changes requested'?'changes':'submitted'
 return <div className="app" data-theme={theme}>
  <header className="topbar"><a className="brand" href="#"><span className="brandicon">B</span> brief<span>ready</span></a><div className="topbar-actions"><div className="topnote"><span className="live-dot"></span> PROJECT CLARITY WORKSPACE</div><button className="theme-toggle" type="button" onClick={()=>setTheme(theme==='light'?'dark':'light')} aria-label={`Switch to ${theme==='light'?'dark':'light'} mode`} aria-pressed={theme==='dark'}><span>{theme==='light'?<Moon size={15}/>:<Sun size={15}/>}</span>{theme==='light'?'Dark mode':'Light mode'}</button></div></header>
  <main className="wrap">
   <section className="intro compact"><div className="eyebrow"><Sparkles size={14}/> FROM CLIENT REQUEST TO CONFIRMED SCOPE</div><h1>One clear brief.<br/><em>Two sides in sync.</em></h1><p>Clients submit the request. Freelancers shape the brief. Clients confirm it. A project reference is created only after approval.</p></section>
   <div className="rolebar"><div className="rolelabel">VIEW AS</div><button className={role==='client'?'role active':'role'} onClick={()=>{setRole('client');setNotice('')}}><UserRound size={16}/> Client</button><button className={role==='freelancer'?'role active':'role'} onClick={()=>{setRole('freelancer');setNotice('')}}><BriefcaseBusiness size={16}/> Freelancer</button><span className="demo-hint">Demo role switch · same browser</span></div>
   {notice&&<div className="successnotice"><CheckCircleIcon/> {notice}</div>}
   {error&&<div className="error">{error}</div>}
   {(sendPhase==='storm'||sendPhase==='flying')&&<div className={`send-flight-layer ${sendPhase==='storm'?'storm-phase':'flight-phase'}`} style={{'--flight-x':flightStart.x+'px','--flight-y':flightStart.y+'px','--flight-p25-x':flightCurve.p25.x+'px','--flight-p25-y':flightCurve.p25.y+'px','--flight-p50-x':flightCurve.p50.x+'px','--flight-p50-y':flightCurve.p50.y+'px','--flight-p75-x':flightCurve.p75.x+'px','--flight-p75-y':flightCurve.p75.y+'px','--flight-end-x':flightCurve.end.x+'px','--flight-end-y':flightCurve.end.y+'px'} as React.CSSProperties} aria-hidden="true"><div className="storm-scene"><span className="storm-cloud cloud-one"/><span className="storm-cloud cloud-two"/><span className="storm-rain"/><span className="storm-bolt"/></div>{sendPhase==='flying'&&<><span className="flight-streak"/><div className="flying-envelope"><span className="envelope-letter"/><span className="envelope-side envelope-side-left"/><span className="envelope-side envelope-side-right"/><span className="envelope-flap"/><span className="envelope-front"/></div></>}</div>}
   {sendPhase==='sent'&&<div className="delivery-popup" role="status" aria-live="polite"><span className="delivery-spark spark-left">✦</span><span className="delivery-spark spark-right">✧</span><span className="delivery-seal"><CheckCheck size={22}/></span><span className="delivery-kicker">DELIVERED</span><strong>Request sent</strong><small>Your freelancer can review it now.</small></div>}
   {role==='client'?<section className="workspace">
    <div className="sectiontop"><div><div className="eyebrow left">CLIENT WORKSPACE</div><h2>Submit a project request</h2><p>Tell the freelancer what you need. Your request will be turned into a draft brief for your review.</p></div><span className="step">01</span></div>
    <div className="formgrid"><label>Project name<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Clothing brand website"/></label><label>Your name<input value={clientName} onChange={e=>setClientName(e.target.value)} placeholder="Your name"/></label><label className="full">Email <span className="optional">Optional for this demo</span><input type="email" value={clientEmail} onChange={e=>setClientEmail(e.target.value)} placeholder="you@example.com"/></label><label className="full">Original project request<textarea rows={6} value={request} onChange={e=>setRequest(e.target.value)} placeholder="Describe what you need in your own words..."/></label></div>
    <div className="formactions"><button className="textbtn" onClick={()=>setRequest(sample)}>Load sample request</button><button className="generate" onClick={createRequest} disabled={sendPhase!=='idle'}><Send size={16}/> Submit request to freelancer <ArrowRight size={15}/></button></div>
    <div className="sectiontop listtop"><div><h3>Your submitted projects</h3><p>Review the brief sent back by your freelancer.</p></div><span className="count">{clientProjects.length} PROJECTS</span></div>
    {clientProjects.length===0?<div className="empty">Your submitted requests will appear here.</div>:<div className="projectlist">{clientProjects.map(p=><article className="projectrow" key={p.id}><div className="projectmain"><b>{p.title}</b><small>Updated {new Date(p.updatedAt).toLocaleString()}</small><span className={`status ${statusClass(p.status)}`}>{p.status}</span>{p.token&&<div className="tokenline"><ShieldCheck size={14}/> Project reference: <strong>{p.token}</strong><button onClick={()=>copy(p.token!)}><Copy size={13}/></button></div>}</div><div className="rowactions">{p.status==='Brief in review'&&<button className="primary small" onClick={()=>{setActiveId(p.id);setBrief(p.brief)}}>Review brief</button>}{p.status==='Changes requested'&&<span className="muted">Waiting for revised brief</span>}{p.status==='Approved'&&<span className="approvedtext"><Check size={14}/> Approved</span>}</div></article>)}</div>}
    <div className="token-lookup"><div><h3>Look up a project reference</h3><p>Enter a project token to view its current status.</p></div><div className="lookupcontrols"><input value={tokenInput} onChange={e=>setTokenInput(e.target.value.toUpperCase())} placeholder="BR-2026-ABCDE"/><button className="secondary" onClick={()=>{const found=projects.find(p=>p.token===tokenInput.trim().toUpperCase());setTokenResult(found||null);if(!found)setError('No approved project found for that reference.')}}>Find project</button></div>{tokenResult&&<div className="lookupresult"><b>{tokenResult.title}</b><span className={`status ${statusClass(tokenResult.status)}`}>{tokenResult.status}</span><small>{tokenResult.token}</small></div>}</div>
   </section>:<section className="workspace">
    <div className="sectiontop"><div><div className="eyebrow left">FREELANCER WORKSPACE</div><h2>Project request dashboard</h2><p>Review incoming requests, prepare briefs and track client confirmations.</p></div><span className="step"><LayoutDashboard size={18}/></span></div>
    <div className="stats"><div><small>INCOMING REQUESTS</small><b>{pending.length}</b></div><div><small>AWAITING CLIENT</small><b>{review.length}</b></div><div><small>APPROVED PROJECTS</small><b>{approved.length}</b></div><div><small>TOTAL PROJECTS</small><b>{projects.length}</b></div></div>
    <div className="sectiontop listtop"><div><h3>All client projects</h3><p>Open a request to create or review its project brief.</p></div><span className="count">{projects.length} TOTAL</span></div>
    {projects.length===0?<div className="empty">No client requests yet. Switch to Client view and submit a sample request.</div>:<div className="projectlist">{projects.map(p=><article className="projectrow" key={p.id}><div className="projectmain"><b>{p.title}</b><small>Client: {p.clientName} · {p.clientEmail||'No email supplied'}</small><span className={`status ${statusClass(p.status)}`}>{p.status}</span>{p.token&&<div className="tokenline"><ShieldCheck size={14}/> {p.token}</div>}</div><div className="rowactions"><button className="secondary small" onClick={()=>{setActiveId(p.id);setBrief(p.brief);setChecked([])}}>{p.status==='Request submitted'||p.status==='Changes requested'?'Prepare brief':'View brief'}</button></div></article>)}</div>}
   </section>}
   {active&&brief&&<section className="workspace briefworkspace">
    <div className="sectiontop"><div><div className="eyebrow left">PROJECT BRIEF · {active.title}</div><h2>{role==='freelancer'?'Review and edit the brief':'Review freelancer’s brief'}</h2><p>Original client wording is retained. Confirm every item before approval.</p></div><button className="textbtn" onClick={()=>{setActiveId('');setBrief(null)}}>Close ×</button></div>
    <div className="source-card"><div className="section-label"><FileText size={15}/> ORIGINAL CLIENT REQUEST <span>VERBATIM</span></div><blockquote>{active.originalRequest}</blockquote></div>
    <div className="analysis-grid">
     <div className="result-card"><div className="section-label"><span className="dot green"></span> CONFIRMED REQUIREMENTS</div><textarea disabled={role==='client'} value={brief.confirmed} onChange={e=>updateBrief('confirmed',e.target.value)} rows={5}/></div>
     <div className="result-card"><div className="section-label"><span className="dot amber"></span> UNCLEAR REQUIREMENTS</div><textarea disabled={role==='client'} value={brief.unclear} onChange={e=>updateBrief('unclear',e.target.value)} rows={5}/></div>
     <div className="result-card"><div className="section-label"><span className="dot red"></span> MISSING DECISIONS</div><textarea disabled={role==='client'} value={brief.missing} onChange={e=>updateBrief('missing',e.target.value)} rows={5}/></div>
     <div className="result-card"><div className="section-label"><ListChecks size={15}/> DELIVERABLES CHECKLIST</div><div className="checklist">{brief.deliverables.map((item,i)=><label className="checkrow" key={i}><input type="checkbox" disabled={role==='client'} checked={!!checked[i]} onChange={e=>setChecked(old=>{const n=[...old];n[i]=e.target.checked;return n})}/><input className="checktext" disabled={role==='client'} value={item} onChange={e=>updateBrief('deliverables',brief.deliverables.map((x,j)=>j===i?e.target.value:x))}/></label>)}</div>{role==='freelancer'&&<button className="addline" onClick={()=>updateBrief('deliverables',[...brief.deliverables,'New deliverable'])}>+ Add deliverable</button>}</div>
     <div className="result-card questions"><div className="section-label"><HelpCircle size={15}/> QUESTIONS FOR THE CLIENT</div><textarea disabled={role==='client'} value={brief.questions} onChange={e=>updateBrief('questions',e.target.value)} rows={5}/></div>
    </div>
    {role==='freelancer'&&<div className="formactions"><button className="secondary" onClick={()=>copy(briefText({...active,brief}))}><Clipboard size={15}/> Copy brief</button><button className="generate" onClick={saveAndSend}><Send size={15}/> Save & send to client <ArrowRight size={15}/></button></div>}
    {role==='client'&&active.status==='Brief in review'&&<div className="approvalbar"><div><b>Does this brief accurately describe your project?</b><small>Approve only when the scope and deliverables are correct.</small></div><div className="approvalbuttons"><button className="secondary" onClick={()=>requestChanges(active.id)}><RefreshCw size={15}/> Request changes</button><button className="generate" onClick={()=>approve(active.id)}><Check size={16}/> Approve brief</button></div></div>}
    {role==='client'&&active.status==='Approved'&&<div className="approvedpanel"><ShieldCheck size={20}/><div><b>Brief approved · Project reference created</b><small>Keep this reference for project tracking: <strong>{active.token}</strong></small></div><button className="secondary small" onClick={()=>copy(active.token||'')}><Copy size={14}/> Copy token</button></div>}
    {role==='client'&&active.status!=='Brief in review'&&active.status!=='Approved'&&<div className="notice">This project is currently: {active.status}. The freelancer will send the brief for your confirmation.</div>}
   </section>}
   <footer><div className="footbrand">B<span>R</span></div><p>BRIEFREADY · UNDERSTAND. AGREE. PLAN. DELIVER.</p><span>ROUND 2 WORKFLOW DEMO</span></footer>
  </main>
 </div>
}
function CheckCircleIcon(){return <CheckCheck size={16}/>}
