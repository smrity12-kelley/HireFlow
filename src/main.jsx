import React,{useEffect,useMemo,useState} from "react";
import {createRoot} from "react-dom/client";
import {BrowserRouter,useLocation,useNavigate,Link,Routes,Route,Navigate} from "react-router-dom";
import axios from "axios";
import {
  LayoutDashboard, BriefcaseBusiness, Users, FileText, CalendarDays,
  UserRound, Plus, Search, Bell, ChevronDown, LogOut, MapPin, Clock3,
  ArrowUpRight, MoreHorizontal, CheckCircle2, Circle, XCircle, Video,
  Upload, Pencil, Trash2, SlidersHorizontal, Sparkles, Menu, X,
  ChevronRight, Building2, IndianRupee, GraduationCap, Mail, Phone,
  ShieldCheck, TrendingUp, Send, ExternalLink
} from "lucide-react";
import "./styles.css";

const API=import.meta.env.VITE_API_URL || "https://hireflow-rji8.onrender.com/api";
const api=axios.create({baseURL:API});
api.interceptors.request.use(c=>{const t=localStorage.getItem("token");if(t)c.headers.Authorization=`Bearer ${t}`;return c});
const user=()=>JSON.parse(localStorage.getItem("user")||"null");
const initials=n=>(n||"U").split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase();
const logout=()=>{localStorage.clear();window.location="/login"};
const statusClass=s=>(s||"").toLowerCase().replaceAll(" ","-");

function Protected({roles,children}){const u=user();if(!u)return <Navigate to="/login"/>;if(roles&&!roles.includes(u.role))return <Navigate to="/dashboard"/>;return children}

const navItems=(role)=>role==="candidate"?[
  ["/dashboard","Overview",LayoutDashboard],["/jobs","Find Jobs",BriefcaseBusiness],
  ["/applications","My Applications",FileText],["/interviews","Interviews",CalendarDays],
  ["/profile","My Profile",UserRound]
]:[
  ["/dashboard","Overview",LayoutDashboard],["/jobs","Jobs",BriefcaseBusiness],
  ["/applications","Applications",Users],["/interviews","Interviews",CalendarDays]
];

function Shell({children}){
 const u=user(),loc=useLocation(),[open,setOpen]=useState(false);
 const items=navItems(u.role);
 return <div className="shell">
  <aside className={"sidebar "+(open?"show":"")}>
   <div className="brand"><span className="brandMark">H</span><span>Hire<span>Flow</span></span></div>
   <div className="workspace"><div className="workspaceIcon"><Building2 size={16}/></div><div><b>{u.role==="candidate"?"Candidate Portal":"Recruitment HQ"}</b><small>{u.role==="admin"?"Administrator":"Talent Team"}</small></div><ChevronDown size={14}/></div>
   <div className="sideLabel">WORKSPACE</div>
   <nav>{items.map(([to,label,Icon])=><Link key={to} onClick={()=>setOpen(false)} className={loc.pathname===to?"sideLink active":"sideLink"} to={to}><Icon size={17}/><span>{label}</span></Link>)}</nav>
   {u.role!=="candidate"&&<Link className="createJob" to="/job/new"><Plus size={17}/> Post new job</Link>}
   <div className="sideBottom"><div className="security"><ShieldCheck size={17}/><div><b>Secure workspace</b><small>Your data is protected</small></div></div><button className="sideLogout" onClick={logout}><LogOut size={16}/> Sign out</button></div>
  </aside>
  {open&&<div className="overlay" onClick={()=>setOpen(false)}/>}
  <section className="page">
   <header className="topbar"><button className="mobileMenu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button><div className="globalSearch"><Search size={16}/><input placeholder="Search jobs, candidates, applications..."/></div><div className="topRight"><button className="roundBtn"><Bell size={17}/><i/></button><div className="userMenu"><div className="avatar">{initials(u.name)}</div><div className="userText"><b>{u.name}</b><small>{u.role}</small></div><ChevronDown size={14}/></div></div></header>
   <main>{children}</main>
  </section>
 </div>
}

function PageTitle({kicker,title,description,action}){return <div className="pageTitle"><div><div className="kicker">{kicker}</div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>}

function Stat({icon:Icon,label,value,trend}){return <div className="statCard"><div className="statIcon"><Icon size={18}/></div><div className="statLabel">{label}</div><strong>{value}</strong>{trend&&<span className="trend"><TrendingUp size={12}/>{trend}</span>}</div>}

function Dashboard(){
 const u=user(),[d,setD]=useState({}),[jobs,setJobs]=useState([]),[apps,setApps]=useState([]);
 useEffect(()=>{api.get(u.role==="candidate"?"/dashboard/candidate":"/dashboard").then(r=>setD(r.data));api.get("/jobs").then(r=>setJobs(r.data.slice(0,4)));if(u.role!=="candidate")api.get("/applications").then(r=>setApps(r.data.slice(0,5)))},[]);
 return <Shell><div className="dashboardHero"><div><div className="eyebrow"><Sparkles size={13}/> {u.role==="candidate"?"CAREER DASHBOARD":"RECRUITMENT DASHBOARD"}</div><h1>Good morning, {u.name.split(" ")[0]} <span>👋</span></h1><p>{u.role==="candidate"?"Discover your next opportunity and track your applications.":"A clear view of your hiring pipeline, candidates and open roles."}</p></div><div className="heroActions">{u.role==="candidate"?<Link className="btnPrimary" to="/jobs">Explore opportunities <ArrowUpRight size={16}/></Link>:<Link className="btnPrimary" to="/job/new"><Plus size={16}/> Post a new job</Link>}</div></div>
 <div className="statsGrid">{u.role==="candidate"?<><Stat icon={FileText} label="Applications" value={d.applications||0}/><Stat icon={CalendarDays} label="Interviews" value={d.interviews||0}/><Stat icon={BriefcaseBusiness} label="Open jobs" value={jobs.length}/></>:<><Stat icon={BriefcaseBusiness} label="Open jobs" value={d.jobs||0} trend="Active"/><Stat icon={Users} label="Candidates" value={d.candidates||0}/><Stat icon={FileText} label="Applications" value={d.applications||0}/><Stat icon={CheckCircle2} label="Shortlisted" value={d.shortlisted||0}/><Stat icon={ShieldCheck} label="Hired" value={d.hired||0}/></>}</div>
 <div className="dashboardGrid"><section className="card"><div className="cardHead"><div><h2>{u.role==="candidate"?"Recommended opportunities":"Latest job openings"}</h2><p>{u.role==="candidate"?"Roles you can explore today.":"Recently published positions."}</p></div><Link to="/jobs" className="textLink">View all <ArrowUpRight size={14}/></Link></div>{jobs.length?jobs.map(j=><div className="jobRow" key={j._id}><div className="companyLogo"><Building2 size={17}/></div><div className="jobRowMain"><b>{j.title}</b><span><MapPin size={12}/>{j.location||"Remote"} · {j.experience||"Any experience"}</span></div><div className="rowSalary">{j.salary||"Competitive"}</div><Link className="iconArrow" to={"/jobs/"+j._id}><ArrowUpRight size={16}/></Link></div>):<Empty text="No open jobs yet."/>}</section>
 <section className="card"><div className="cardHead"><div><h2>{u.role==="candidate"?"Application journey":"Recent applications"}</h2><p>{u.role==="candidate"?"Your path from application to hire.":"Latest candidate activity."}</p></div></div>{u.role==="candidate"?<Journey/>:apps.length?apps.map(a=><div className="appMini" key={a._id}><div className="avatar small">{initials(a.candidate?.name)}</div><div><b>{a.candidate?.name||"Candidate"}</b><span>{a.job?.title||"Position"}</span></div><span className={"status "+statusClass(a.status)}>{a.status}</span></div>):<Empty text="No applications yet."/>}</section></div>
 </Shell>
}

function Journey(){return <div className="journey">{["Applied","Under Review","Shortlisted","Interview","Selected/Hired"].map((x,i)=><div className="journeyItem" key={x}><div className="journeyDot">{i===0?<CheckCircle2 size={16}/>:<Circle size={16}/>}</div><div><b>{x}</b><small>{i===0?"Application starts here":"Next milestone"}</small></div>{i<4&&<div className="journeyLine"/>}</div>)}</div>}

function Empty({text}){return <div className="empty"><div className="emptyIcon">◌</div>{text}</div>}

function Jobs(){
 const u=user(),[jobs,setJobs]=useState([]),[q,setQ]=useState(""),[loc,setLoc]=useState(""),[type,setType]=useState("");
 const load=()=>api.get("/jobs",{params:{search:q,location:loc,type}}).then(r=>setJobs(r.data));
 useEffect(()=>{load()},[]);
 const del=async id=>{if(confirm("Delete this job?")){await api.delete("/jobs/"+id);load()}};
 return <Shell><PageTitle kicker="OPPORTUNITIES" title="Find the right opportunity" description="Explore open roles from the recruitment workspace." action={u.role!=="candidate"&&<Link className="btnPrimary" to="/job/new"><Plus size={16}/> Post a job</Link>}/>
 <div className="filterBar"><div className="filterInput"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by job title or skill"/></div><div className="filterInput"><MapPin size={16}/><input value={loc} onChange={e=>setLoc(e.target.value)} placeholder="Location"/></div><select value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option><option>Full-time</option><option>Part-time</option><option>Internship</option><option>Contract</option></select><button className="filterBtn" onClick={load}><SlidersHorizontal size={15}/> Filter</button></div>
 <div className="resultsBar"><span><b>{jobs.length}</b> open positions</span><span>Updated recently</span></div>
 <div className="jobGrid">{jobs.map(j=><article className="jobCard" key={j._id}><div className="jobTop"><div className="companyLogo large"><Building2 size={19}/></div><span className="openBadge"><span/> Open</span></div><h2>{j.title}</h2><div className="jobMeta"><span><MapPin size={13}/>{j.location||"Remote"}</span><span><Clock3 size={13}/>{j.type}</span></div><p>{j.description?.slice(0,150)}{j.description?.length>150?"…":""}</p><div className="skillList">{(j.skills||[]).slice(0,5).map(s=><span key={s}>{s}</span>)}</div><div className="jobBottom"><div><b>{j.salary||"Salary not disclosed"}</b><small>{j.experience||"Experience flexible"}</small></div>{u.role==="candidate"?<Link className="btnPrimary compact" to={"/jobs/"+j._id}>View role <ArrowUpRight size={14}/></Link>:<div className="rowActions"><Link className="btnGhost" to={"/job/edit/"+j._id}><Pencil size={13}/> Edit</Link><button className="btnDanger" onClick={()=>del(j._id)}><Trash2 size={13}/></button></div>}</div></article>)}</div>{!jobs.length&&<div className="card"><Empty text="No jobs match your search."/></div>}</Shell>
}

function JobForm({edit=false}){
 const nav=useNavigate(),loc=useLocation(),id=loc.pathname.split("/").pop();
 const [f,setF]=useState({title:"",description:"",skills:"",experience:"",salary:"",location:"",type:"Full-time",deadline:""});
 useEffect(()=>{if(edit)api.get("/jobs/"+id).then(r=>setF({...r.data,skills:(r.data.skills||[]).join(",")}))},[]);
 const set=(k,v)=>setF(x=>({...x,[k]:v}));
 const submit=async e=>{e.preventDefault();await(edit?api.put("/jobs/"+id,f):api.post("/jobs",f));nav("/jobs")};
 return <Shell><PageTitle kicker="JOB MANAGEMENT" title={edit?"Edit job":"Create a new job"} description={edit?"Keep the position information current.":"Publish a polished job post for your candidate pipeline."}/><div className="formLayout"><form className="formCard" onSubmit={submit}><div className="formSection"><div className="sectionTitle"><span>01</span><div><h3>Position details</h3><p>Tell candidates what they are applying for.</p></div></div><div className="fieldGrid"><Field label="Job title" required value={f.title} set={v=>set("title",v)} placeholder="Software Development Engineer II"/><Field label="Location" value={f.location} set={v=>set("location",v)} placeholder="Bangalore, Karnataka"/><Field label="Experience" value={f.experience} set={v=>set("experience",v)} placeholder="2-5 years"/><Field label="Salary" value={f.salary} set={v=>set("salary",v)} placeholder="₹12-20 LPA"/><Field label="Deadline" type="date" value={f.deadline||""} set={v=>set("deadline",v)}/><label>Employment type<select value={f.type} onChange={e=>set("type",e.target.value)}><option>Full-time</option><option>Part-time</option><option>Internship</option><option>Contract</option></select></label></div></div><div className="formSection"><div className="sectionTitle"><span>02</span><div><h3>Skills & description</h3><p>Add the capabilities and context candidates need.</p></div></div><Field label="Skills" value={f.skills} set={v=>set("skills",v)} placeholder="Java, Spring Boot, React.js, SQL, AWS"/><label>Job description<textarea required rows="11" value={f.description} onChange={e=>set("description",e.target.value)} placeholder="Describe responsibilities, requirements, team culture and what success looks like..."/></label></div><div className="formFooter"><Link className="btnGhost" to="/jobs">Cancel</Link><button className="btnPrimary">{edit?"Save changes":"Publish position"} <ArrowUpRight size={15}/></button></div></form><aside className="previewCard"><div className="previewLabel">LIVE PREVIEW</div><div className="companyLogo xlarge"><Building2 size={22}/></div><span className="openBadge"><span/> Open</span><h2>{f.title||"Your job title"}</h2><p>{f.location||"Location"} · {f.type}</p><div className="previewSalary">{f.salary||"Salary"} <small>{f.experience||"Experience"}</small></div><div className="skillList">{(f.skills||"Add skills").split(",").filter(Boolean).slice(0,5).map((s,i)=><span key={i}>{s.trim()}</span>)}</div></aside></div></Shell>
}

function Field({label,value,set,placeholder,type="text",required=false}){return <label>{label}{required&&<em>Required</em>}<input required={required} type={type} value={value} onChange={e=>set(e.target.value)} placeholder={placeholder}/></label>}

function JobDetail(){
 const id=useLocation().pathname.split("/").pop(),[j,setJ]=useState(null),[cover,setCover]=useState(""),[msg,setMsg]=useState("");
 useEffect(()=>{api.get("/jobs/"+id).then(r=>setJ(r.data))},[]);
 if(!j)return <Shell><Empty text="Loading role..."/></Shell>;
 const apply=async()=>{try{await api.post("/applications",{jobId:id,coverLetter:cover});setMsg("Application submitted successfully.")}catch(e){setMsg(e.response?.data?.message||"Unable to apply.")}};
 return <Shell><div className="detailPage"><Link className="backLink" to="/jobs">← Back to jobs</Link><div className="detailHero card"><div className="companyLogo xlarge"><Building2 size={25}/></div><div><span className="openBadge"><span/> Open position</span><h1>{j.title}</h1><div className="jobMeta"><span><MapPin size={14}/>{j.location||"Remote"}</span><span><Clock3 size={14}/>{j.type}</span><span><GraduationCap size={14}/>{j.experience||"Any experience"}</span></div></div></div><div className="detailGrid"><article className="card detailBody"><h2>About the role</h2><p className="longText">{j.description}</p><h2>Skills & requirements</h2><div className="skillList">{(j.skills||[]).map(s=><span key={s}>{s}</span>)}</div></article><aside className="applyCard"><div className="kicker">COMPENSATION</div><strong>{j.salary||"Competitive"}</strong>{j.deadline&&<p>Applications close <b>{j.deadline}</b></p>}<hr/><h3>Ready to apply?</h3><textarea rows="6" value={cover} onChange={e=>setCover(e.target.value)} placeholder="Optional cover letter..."/><button className="btnPrimary full" onClick={apply}><Send size={15}/> Submit application</button>{msg&&<div className={msg.includes("successfully")?"successBox":"errorBox"}>{msg}</div>}</aside></div></div></Shell>
}

function Applications(){
 const u=user(),[items,setItems]=useState([]);
 const load=()=>api.get(u.role==="candidate"?"/applications/my":"/applications").then(r=>setItems(r.data));
 useEffect(()=>{load()},[]);
 const update=async(id,status)=>{await api.put("/applications/"+id+"/status",{status});load()};
 return <Shell><PageTitle kicker="PIPELINE" title={u.role==="candidate"?"My applications":"Candidate applications"} description={u.role==="candidate"?"Track every opportunity from application to outcome.":"Review candidates and move them through the hiring pipeline."}/><div className="tableCard"><table><thead><tr><th>Candidate</th><th>Position</th><th>Applied</th><th>Status</th><th>{u.role==="candidate"?"":"Manage"}</th></tr></thead><tbody>{items.map(a=><tr key={a._id}><td><div className="candidateCell"><div className="avatar small">{initials(a.candidate?.name||u.name)}</div><div><b>{a.candidate?.name||u.name}</b><small>{a.candidate?.email||u.email}</small></div></div></td><td><b>{a.job?.title||"Position"}</b><small>{a.job?.location||""}</small></td><td>{new Date(a.appliedAt||a.createdAt).toLocaleDateString()}</td><td><span className={"status "+statusClass(a.status)}>{a.status}</span></td><td>{u.role!=="candidate"&&<select className="tableSelect" value={a.status} onChange={e=>update(a._id,e.target.value)}>{["Applied","Under Review","Shortlisted","Interview","Selected","Rejected","Hired"].map(x=><option key={x}>{x}</option>)}</select>}</td></tr>)}</tbody></table>{!items.length&&<Empty text="No applications yet."/ >}</div></Shell>
}

function Interviews(){
 const u=user(),[items,setItems]=useState([]),[apps,setApps]=useState([]),[f,setF]=useState({application:"",date:"",time:"",mode:"Online",meetingLink:"",notes:""});
 const load=()=>api.get(u.role==="candidate"?"/interviews/my":"/interviews").then(r=>setItems(r.data));
 useEffect(()=>{load();if(u.role!=="candidate")api.get("/applications").then(r=>setApps(r.data.filter(a=>["Shortlisted","Interview"].includes(a.status))))},[]);
 const create=async e=>{e.preventDefault();await api.post("/interviews",f);setF({application:"",date:"",time:"",mode:"Online",meetingLink:"",notes:""});load()};
 const result=async(id,r)=>{await api.put("/interviews/"+id,{result:r,feedback:prompt("Interview feedback")||""});load()};
 return <Shell><PageTitle kicker="INTERVIEWS" title="Interview center" description="Schedule conversations, join meetings and record outcomes."/>
 {u.role!=="candidate"&&<div className="card scheduleCard"><div className="cardHead"><div><h2>Schedule an interview</h2><p>Choose a shortlisted candidate and set the details.</p></div><CalendarDays size={20} className="mutedIcon"/></div><form className="scheduleGrid" onSubmit={create}><select required value={f.application} onChange={e=>setF({...f,application:e.target.value})}><option value="">Select candidate / position</option>{apps.map(a=><option key={a._id} value={a._id}>{a.candidate?.name} — {a.job?.title}</option>)}</select><input type="date" required value={f.date} onChange={e=>setF({...f,date:e.target.value})}/><input type="time" required value={f.time} onChange={e=>setF({...f,time:e.target.value})}/><select value={f.mode} onChange={e=>setF({...f,mode:e.target.value})}><option>Online</option><option>Offline</option><option>Phone</option></select><input placeholder="Meeting link" value={f.meetingLink} onChange={e=>setF({...f,meetingLink:e.target.value})}/><button className="btnPrimary">Schedule <ArrowUpRight size={14}/></button></form></div>}
 <div className="interviewGrid">{items.map(i=><article className="interviewCard" key={i._id}><div className="interviewHead"><div><span className="miniKicker">UPCOMING INTERVIEW</span><h2>{i.application?.job?.title||"Interview"}</h2></div><span className={"status "+(i.result==="Pending"?"pending":statusClass(i.result))}>{i.result}</span></div><div className="interviewDetails"><div><CalendarDays size={15}/><span>DATE<strong>{i.date}</strong></span></div><div><Clock3 size={15}/><span>TIME<strong>{i.time}</strong></span></div><div><Video size={15}/><span>MODE<strong>{i.mode}</strong></span></div></div>{i.application?.candidate&&<div className="candidateLine"><div className="avatar small">{initials(i.application.candidate.name)}</div><div><small>Candidate</small><b>{i.application.candidate.name}</b></div></div>}{i.meetingLink&&<a className="meetingBtn" href={i.meetingLink} target="_blank"><Video size={14}/> Join meeting <ExternalLink size={13}/></a>}{u.role!=="candidate"&&i.result==="Pending"&&<div className="resultActions"><button className="btnSuccess" onClick={()=>result(i._id,"Selected")}><CheckCircle2 size={14}/> Mark selected</button><button className="btnDanger" onClick={()=>result(i._id,"Rejected")}><XCircle size={14}/> Reject</button></div>}</article>)}</div>{!items.length&&<div className="card"><Empty text="No interviews scheduled yet."/></div>}</Shell>
}

function Profile(){
 const [u,setU]=useState({}),[f,setF]=useState({name:"",phone:"",skills:"",education:"",experience:""}),[msg,setMsg]=useState("");
 useEffect(()=>{api.get("/users/me").then(r=>{setU(r.data);setF({name:r.data.name||"",phone:r.data.phone||"",skills:(r.data.skills||[]).join(", "),education:r.data.education||"",experience:r.data.experience||""})})},[]);
 const save=async e=>{e.preventDefault();await api.put("/users/me",{...f,skills:f.skills.split(",").map(x=>x.trim()).filter(Boolean)});setMsg("Profile saved successfully.")};
 const upload=async e=>{const file=e.target.files[0];if(!file)return;const fd=new FormData();fd.append("resume",file);await api.post("/users/resume",fd);setMsg("Resume uploaded successfully.");const r=await api.get("/users/me");setU(r.data)};
 return <Shell><PageTitle kicker="ACCOUNT" title="My profile" description="Keep your profile and resume ready for your next opportunity."/><div className="profileGrid"><aside className="profileCard card"><div className="profileCover"/><div className="profileAvatar">{initials(u.name)}</div><h2>{u.name}</h2><p>{u.email}</p><span className="profileRole">Candidate</span><div className="profileContact"><span><Mail size={13}/>{u.email}</span>{u.phone&&<span><Phone size={13}/>{u.phone}</span>}</div></aside><div className="formCard"><form onSubmit={save}><div className="sectionTitle"><span>01</span><div><h3>Personal information</h3><p>Make your candidate profile complete.</p></div></div><div className="fieldGrid"><Field label="Full name" value={f.name} set={v=>setF({...f,name:v})}/><Field label="Phone" value={f.phone} set={v=>setF({...f,phone:v})}/><Field label="Skills" value={f.skills} set={v=>setF({...f,skills:v})} placeholder="React, Node.js, MongoDB"/><Field label="Education" value={f.education} set={v=>setF({...f,education:v})}/><Field label="Experience" value={f.experience} set={v=>setF({...f,experience:v})}/></div><button className="btnPrimary">Save profile <CheckCircle2 size={15}/></button></form><div className="resumeBox"><div><div className="resumeIcon"><FileText size={18}/></div><div><b>Resume</b><small>{u.resume?"Resume uploaded":"PDF, DOC or DOCX · Max 5 MB"}</small></div></div><label className="uploadBtn"><Upload size={14}/> {u.resume?"Replace":"Upload"}<input type="file" accept=".pdf,.doc,.docx" onChange={upload}/></label></div>{u.resume&&<a className="resumeLink" target="_blank" href={API.replace("/api","")+u.resume}>View current resume <ExternalLink size={13}/></a>}{msg&&<div className="successBox">{msg}</div>}</div></div></Shell>
}

function Login({register=false}){
 const nav=useNavigate(),[f,setF]=useState({name:"",email:"",password:"",role:"candidate"}),[err,setErr]=useState("");
 const submit=async e=>{e.preventDefault();try{if(register){await api.post("/auth/register",f);nav("/login")}else{const r=await api.post("/auth/login",f);localStorage.setItem("token",r.data.token);localStorage.setItem("user",JSON.stringify(r.data.user));nav("/dashboard")}}catch(e){setErr(e.response?.data?.message||"Something went wrong")}};
 return <div className="authPage"><div className="authGlow"/><div className="authBrand"><span className="brandMark">H</span>Hire<span>Flow</span></div><div className="authLayout"><div className="authStory"><span className="storyBadge"><Sparkles size={13}/> Modern hiring, simplified</span><h1>Build teams people <i>love</i> to join.</h1><p>One elegant workspace for jobs, candidates, interviews and hiring decisions.</p><div className="storyStats"><span><b>01</b><small>Post roles</small></span><span><b>02</b><small>Review talent</small></span><span><b>03</b><small>Hire faster</small></span></div></div><div className="authCard"><div className="authTop"><div className="authIcon">H</div><div><h2>{register?"Create your account":"Welcome back"}</h2><p>{register?"Set up your workspace in a minute.":"Sign in to continue to HireFlow."}</p></div></div>{err&&<div className="errorBox">{err}</div>}<form onSubmit={submit}>{register&&<Field label="Full name" required value={f.name} set={v=>setF({...f,name:v})} placeholder="Smriti Mishra"/>}<Field label="Email" required type="email" value={f.email} set={v=>setF({...f,email:v})} placeholder="you@example.com"/><Field label="Password" required type="password" value={f.password} set={v=>setF({...f,password:v})} placeholder="••••••••"/>{register&&<label>Account type<select value={f.role} onChange={e=>setF({...f,role:e.target.value})}><option value="candidate">Candidate</option><option value="hr">HR</option></select></label>}<button className="btnPrimary full">{register?"Create account":"Sign in"} <ArrowUpRight size={15}/></button></form><div className="authSwitch">{register?"Already have an account?":"New to HireFlow?"} <Link to={register?"/login":"/register"}>{register?"Sign in":"Create account"}</Link></div><div className="authSecure"><ShieldCheck size={13}/> Secure authentication · Your information stays private</div></div></div></div>
}

function App(){return <Routes><Route path="/" element={<Navigate to={user()?"/dashboard":"/login"}/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Login register/>}/><Route path="/dashboard" element={<Protected><Dashboard/></Protected>}/><Route path="/jobs" element={<Protected><Jobs/></Protected>}/><Route path="/jobs/:id" element={<Protected roles={["candidate"]}><JobDetail/></Protected>}/><Route path="/job/new" element={<Protected roles={["hr","admin"]}><JobForm/></Protected>}/><Route path="/job/edit/:id" element={<Protected roles={["hr","admin"]}><JobForm edit/></Protected>}/><Route path="/applications" element={<Protected><Applications/></Protected>}/><Route path="/interviews" element={<Protected><Interviews/></Protected>}/><Route path="/profile" element={<Protected roles={["candidate"]}><Profile/></Protected>}/><Route path="*" element={<Navigate to="/"/>}/></Routes>}
createRoot(document.getElementById("root")).render(<BrowserRouter><App/></BrowserRouter>);