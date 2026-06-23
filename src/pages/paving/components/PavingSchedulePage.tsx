import React,{useEffect,useMemo,useRef,useState}from"react";import{DragDropContext,type DropResult}from"@hello-pangea/dnd";import{supabase}from"../../../supabaseClient";import{buildRepeatedPavingJob}from"../utils/clonePavingJob";import{getRepeatDates}from"../utils/pavingRepeat";import type{ProjectLite}from"../../shared/projectTypes";import type{PavingJob,JobsByDate,GridDay,PavingLogEntry}from"../types";import{useCreateProjectFlow}from"../../shared/hooks/useCreateProjectFlow";import{CreateProjectDialog}from"../../shared/components/CreateProjectDialog";import ChangeLogsDrawer from"../../shared/components/ChangeLogsDrawer";import{cryptoRandomId}from"../../shared/utils/id";import{CreatePavingJobModal}from"./CreatePavingJobModal";import{UnscheduledJobsPanel}from"./UnscheduledJobsPanel";import{PavingCalendarGrid}from"./PavingCalendarGrid";import{useIsMobile}from"../../shared/hooks/useIsMobile";import{usePavingLogs}from"../hooks/usePavingLogs";import{addDays,buildMonthGridDays,buildWeekGridDays,formatDayLabel,parseDayFromDroppable,startOfMonth,toISODate}from"../utils/pavingDates";import{downloadPavingSchedulePdf}from"../utils/pavingScheduleDownload";const NEW_PROJECT_OPTION="__new_project__";const DEFAULT_JOB_COLOR="#0a2a5e";const DARK_GRAY_HEX="#4b5563";type PavingSchedulePageProps={actor:string|null;setSubtitle?:(subtitle:string)=>void;};type ForemanOption={id:string;name:string;};type RepeatDraft={sourceJob:PavingJob;sourceDate:string;};type RepeatForm={endDate:string;skipWeekends:boolean;};function normalizeProjectRelation(rel:any):ProjectLite|undefined{if(!rel)return undefined;const p=Array.isArray(rel)?rel[0]:rel;if(!p)return undefined;return{id:p.id,name:p.name,capacity:p.capacity??null,description:p.description??null};}function getTodayWeekStart():Date{const today=new Date();const week=buildWeekGridDays(today);return week[0]?.date??today;}function startOfWeekMonday(d:Date):Date{const day=d.getDay();// 0=Sun, 1=Mon
const diff=day===0?-6:1-day;const out=new Date(d);out.setDate(out.getDate()+diff);out.setHours(0,0,0,0);return out;}function normalizeName(name:string|null|undefined):string{return(name??"").trim();}function keyName(name:string):string{return normalizeName(name).toLowerCase();}type DownloadKind="3week"|"month"|null;type MobileViewMode="agenda"|"week";function dowShort(d:Date){return d.toLocaleDateString(undefined,{weekday:"short"});}function monthShort(d:Date){return d.toLocaleDateString(undefined,{month:"short"});}function safeHexToRgba(hex:string,alpha:number){const h=(hex||"").trim();const m=/^#?([0-9a-f]{6})$/i.exec(h);if(!m)return`rgba(10, 42, 94, ${alpha})`;// fallback
const n=parseInt(m[1],16);const r=n>>16&255;const g=n>>8&255;const b=n&255;return`rgba(${r}, ${g}, ${b}, ${alpha})`;}function formatLongDay(dISO:string){const d=new Date(dISO+"T00:00:00");const weekday=d.toLocaleDateString(undefined,{weekday:"long"});const month=d.toLocaleDateString(undefined,{month:"long"});const day=d.toLocaleDateString(undefined,{day:"numeric"});return`${weekday}, ${month} ${day}`;}function normalizeHex6(v:string|null|undefined):string{const raw=(v??"").trim();if(!raw)return"";const s=raw.startsWith("#")?raw:`#${raw}`;const m=/^#([0-9a-f]{6})$/i.exec(s);return m?`#${m[1].toLowerCase()}`:"";}export default function PavingSchedulePage({actor}:PavingSchedulePageProps){const[loading,setLoading]=useState(true);const[errorMsg,setErrorMsg]=useState<string|null>(null);const[jobs,setJobs]=useState<PavingJob[]>([]);const[projects,setProjects]=useState<ProjectLite[]>([]);const[foremen,setForemen]=useState<ForemanOption[]>([]);const[repeatDraft,setRepeatDraft]=useState<RepeatDraft|null>(null);const[repeatForm,setRepeatForm]=useState<RepeatForm>({endDate:"",skipWeekends:true});const[repeatSaving,setRepeatSaving]=useState(false);const[repeatErr,setRepeatErr]=useState<string|null>(null);const isMobileWidth=useIsMobile();const[isMobileLike,setIsMobileLike]=useState<boolean>(()=>{if(typeof window==="undefined")return isMobileWidth;try{const coarse=window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches??false;return isMobileWidth||coarse;}catch{return isMobileWidth;}});useEffect(()=>{if(typeof window==="undefined")return;const mq=window.matchMedia?.("(hover: none) and (pointer: coarse)");const update=()=>{const coarse=mq?.matches??false;setIsMobileLike(isMobileWidth||coarse);};update();window.addEventListener("resize",update);mq?.addEventListener?.("change",update);return()=>{window.removeEventListener("resize",update);mq?.removeEventListener?.("change",update);};},[isMobileWidth]);const[currentMonth,setCurrentMonth]=useState<Date>(()=>startOfMonth(new Date()));const[currentWeekStart,setCurrentWeekStart]=useState<Date>(()=>getTodayWeekStart());const[mobileSelectedISO,setMobileSelectedISO]=useState<string>(()=>toISODate(new Date()));const[mobileViewMode,setMobileViewMode]=useState<MobileViewMode>("week");const todayISO=useMemo(()=>toISODate(new Date()),[]);const[createOpen,setCreateOpen]=useState(false);const[createSaving,setCreateSaving]=useState(false);const[createErr,setCreateErr]=useState<string|null>(null);const[createDate,setCreateDate]=useState<string|null>(null);const[createProjectId,setCreateProjectId]=useState<string>("");const[createForeman,setCreateForeman]=useState<string>("");const[createProjectNotes,setCreateProjectNotes]=useState<string>("");const[editingJob,setEditingJob]=useState<PavingJob|null>(null);const[editProjectColorHex,setEditProjectColorHex]=useState<string>(DEFAULT_JOB_COLOR);const[mobileMenuOpen,setMobileMenuOpen]=useState(false);const mobileMenuBtnRef=useRef<HTMLButtonElement|null>(null);const mobileMenuPanelRef=useRef<HTMLDivElement|null>(null);const chipsScrollRef=useRef<HTMLDivElement|null>(null);const mobileContentScrollRef=useRef<HTMLDivElement|null>(null);const{isOpen:isCreateProjectOpen,openCreateProject,handleComplete:handleCreateProjectComplete,handleCancel:handleCreateProjectCancel}=useCreateProjectFlow();const{showLogs,setShowLogs,logFilterProjectName,setLogFilterProjectName,items:pavingLogItems,projectNameOptions,pushLog,persistLog,loadLogs}=usePavingLogs({actor,projects});const filteredPavingLogItems=useMemo(()=>{const selected=(logFilterProjectName??"").trim();if(!selected)return pavingLogItems;const selKey=selected.toLowerCase();return(pavingLogItems??[]).filter((it:PavingLogEntry)=>{const jobTitle=String(it.jobTitle??"").trim();const projectNameFallback=String((it as any).projectName??"").trim();const key1=jobTitle.toLowerCase();if(key1===selKey)return true;const key2=projectNameFallback.toLowerCase();if(key2&&key2===selKey)return true;return false;});},[pavingLogItems,logFilterProjectName]);const[sendingSchedule,setSendingSchedule]=useState(false);const[sendScheduleError,setSendScheduleError]=useState<string|null>(null);const[downloadingSchedule,setDownloadingSchedule]=useState(false);const[downloadKind,setDownloadKind]=useState<DownloadKind>(null);const[downloadScheduleError,setDownloadScheduleError]=useState<string|null>(null);const handleLogout=async()=>{try{localStorage.setItem("ter_previousSessionAt",localStorage.getItem("ter_lastActivityAt")||"");await supabase!.auth.signOut();window.location.reload();}catch(e){console.error("[auth] logout failed",e);alert("Failed to log out. Please try again.");}};function openRepeatJob(job:PavingJob,sourceDate:string){if(!sourceDate)return;setRepeatDraft({sourceJob:job,sourceDate});setRepeatForm({endDate:sourceDate,skipWeekends:true});setRepeatErr(null);}function closeRepeatJob(){if(repeatSaving)return;setRepeatDraft(null);setRepeatForm({endDate:"",skipWeekends:true});setRepeatErr(null);}async function handleConfirmRepeat(){if(!repeatDraft)return;const{sourceJob,sourceDate}=repeatDraft;const{endDate,skipWeekends}=repeatForm;if(!endDate){setRepeatErr("Please select an end date.");return;}const allDates=getRepeatDates(sourceDate,endDate,skipWeekends);const targetDates=allDates.filter(d=>d!==sourceDate);if(targetDates.length===0){setRepeatErr("No additional days selected to repeat.");return;}setRepeatSaving(true);setRepeatErr(null);try{const rows=targetDates.map(targetDate=>buildRepeatedPavingJob({sourceJob,targetDate}));const{data,error}=await supabase!.from("paving_jobs").insert(rows).select("id, project_id, scheduled_date, foreman, project_notes, is_done, project_name_snapshot, job_color_hex");if(error)throw error;const title=getJobDisplayName(sourceJob);const now=new Date().toISOString();for(const row of data??[]){const addEntry:PavingLogEntry={id:cryptoRandomId(),at:now,actor:actor??null,jobId:row.id,jobTitle:title,action:"ADD",fromValue:"Repeated job",toValue:formatDayLabel(row.scheduled_date),source:"local"};pushLog(addEntry);void persistLog(addEntry).catch(()=>{});}await loadData();closeRepeatJob();}catch(e:any){console.error("[paving] repeat job error",e);setRepeatErr(e?.message??"Failed to repeat paving job.");}finally{setRepeatSaving(false);}}useEffect(()=>{if(!mobileMenuOpen)return;const onKeyDown=(e:KeyboardEvent)=>{if(e.key==="Escape")setMobileMenuOpen(false);};const onPointerDown=(e:MouseEvent|TouchEvent)=>{const t=e.target as Node|null;if(!t)return;if(mobileMenuPanelRef.current?.contains(t))return;if(mobileMenuBtnRef.current?.contains(t))return;setMobileMenuOpen(false);};window.addEventListener("keydown",onKeyDown);window.addEventListener("mousedown",onPointerDown,{passive:true}as any);window.addEventListener("touchstart",onPointerDown,{passive:true}as any);return()=>{window.removeEventListener("keydown",onKeyDown);window.removeEventListener("mousedown",onPointerDown as any);window.removeEventListener("touchstart",onPointerDown as any);};},[mobileMenuOpen]);function getProjectById(id:string):ProjectLite|undefined{return projects.find(p=>p.id===id);}function getJobDisplayNameLocal(job:PavingJob):string{const proj=job.project??getProjectById(job.project_id);return proj?.name??job.project_name_snapshot??job.project_id;}function getJobDisplayName(job:PavingJob):string{return getJobDisplayNameLocal(job);}function getProjectName(projectId:string):string{return getProjectById(projectId)?.name??"";}function getCurrentProjectColor(projectId:string):string{const found=jobs.find(j=>j.project_id===projectId&&j.job_color_hex)?.job_color_hex??null;return found||DEFAULT_JOB_COLOR;}useEffect(()=>{if(!createOpen)return;if(editingJob)return;// edit flow already sets color in openEditJob
if(!createProjectId){setEditProjectColorHex(DEFAULT_JOB_COLOR);return;}const c=getCurrentProjectColor(createProjectId);const normalized=normalizeHex6(c)||normalizeHex6(DEFAULT_JOB_COLOR)||DEFAULT_JOB_COLOR;setEditProjectColorHex(normalized);},[createOpen,editingJob,createProjectId,jobs]);function openCreateJob(date:string|null){setEditingJob(null);setCreateDate(date);setCreateProjectId("");setCreateForeman("");setCreateErr(null);setEditProjectColorHex(DEFAULT_JOB_COLOR);setCreateProjectNotes("");setCreateOpen(true);}function openEditJob(job:PavingJob){setEditingJob(job);setCreateDate(job.scheduled_date);setCreateProjectId(job.project_id);setCreateForeman(job.foreman??"");setCreateErr(null);const existingColor=jobs.find(j=>j.project_id===job.project_id&&j.job_color_hex)?.job_color_hex??DEFAULT_JOB_COLOR;setEditProjectColorHex(existingColor);setCreateProjectNotes(job.project_notes??"");setCreateOpen(true);}function closeCreateJob(){if(createSaving)return;setCreateOpen(false);setCreateErr(null);setEditingJob(null);setCreateProjectNotes("");}const monthGridDays:GridDay[]=useMemo(()=>buildMonthGridDays(currentMonth),[currentMonth]);const weekGridDays:GridDay[]=useMemo(()=>buildWeekGridDays(currentWeekStart),[currentWeekStart]);const activeJobs=useMemo(()=>jobs.filter(j=>!j.is_done),[jobs]);const jobsByDate:JobsByDate=useMemo(()=>{const map:JobsByDate={};for(const j of jobs){if(!j.scheduled_date)continue;if(!map[j.scheduled_date])map[j.scheduled_date]=[];map[j.scheduled_date].push(j);}return map;},[jobs]);const unassignedJobs=useMemo(()=>activeJobs.filter(j=>!j.scheduled_date),[activeJobs]);const mobileAgendaJobs=useMemo(()=>{const list=(jobsByDate[mobileSelectedISO]??[]).slice();list.sort((a,b)=>getJobDisplayNameLocal(a).localeCompare(getJobDisplayNameLocal(b)));return list;},[jobsByDate,mobileSelectedISO]);const mobileSelectedDateLabel=useMemo(()=>{const d=new Date(mobileSelectedISO+"T00:00:00");const weekday=d.toLocaleDateString(undefined,{weekday:"long"});const month=d.toLocaleDateString(undefined,{month:"long"});const day=d.toLocaleDateString(undefined,{day:"numeric"});return`${weekday}, ${month} ${day}`;},[mobileSelectedISO]);async function loadData(){try{setLoading(true);setErrorMsg(null);const{data,error}=await supabase!.from("paving_jobs").select("id, project_id, scheduled_date, foreman, project_notes, is_done, job_color_hex, project_name_snapshot, project:projects(id, name, capacity, description)");if(error)throw error;const rows=(data??[])as any[];const projMap=new Map<string,ProjectLite>();const jobsList:PavingJob[]=rows.map(r=>{const projLite=normalizeProjectRelation((r as any).project);if(projLite)projMap.set(projLite.id,projLite);return{id:r.id,project_id:r.project_id,scheduled_date:r.scheduled_date,foreman:r.foreman,is_done:r.is_done??false,project_notes:r.project_notes??null,project_name_snapshot:r.project_name_snapshot??null,project:projLite,job_color_hex:r.job_color_hex??null};});const usedRowsSorted=[...rows].sort((a,b)=>{const ad=a?.scheduled_date??"";const bd=b?.scheduled_date??"";return bd.localeCompare(ad);});const usedForemanNames:string[]=[];const usedSeen=new Set<string>();for(const r of usedRowsSorted){const name=normalizeName(r?.foreman);if(!name)continue;const key=keyName(name);if(usedSeen.has(key))continue;usedSeen.add(key);usedForemanNames.push(name);}const{data:foremanRows,error:foremanErr}=await supabase!.from("v_employees_with_project").select("id, full_name, role").in("role",["FM","Foreman"]);if(foremanErr)throw foremanErr;const employeeForemen:ForemanOption[]=(foremanRows??[]).map((r:any)=>({id:r.id as string,name:normalizeName(r.full_name as string)})).filter(o=>!!o.name);const usedSet=new Set(usedForemanNames.map(n=>keyName(n)));const combinedForemen:ForemanOption[]=[...usedForemanNames.map(name=>({id:`used:${keyName(name)}`,name})),...employeeForemen.filter(o=>!usedSet.has(keyName(o.name)))];setJobs(jobsList);setProjects(Array.from(projMap.values()));setForemen(combinedForemen);}catch(e:any){console.error("[paving] load error",e);setErrorMsg(e?.message??"Failed to load paving schedule");}finally{setLoading(false);}}useEffect(()=>{void loadData();},[]);useEffect(()=>{if(!isMobileLike)return;const today=new Date();const isSameMonth=today.getFullYear()===currentMonth.getFullYear()&&today.getMonth()===currentMonth.getMonth();if(isSameMonth){setCurrentWeekStart(getTodayWeekStart());}else{const wk=buildWeekGridDays(currentMonth);setCurrentWeekStart(wk[0]?.date??currentMonth);}},[isMobileLike,currentMonth]);useEffect(()=>{if(!isMobileLike)return;const week=buildWeekGridDays(currentWeekStart);const weekISOs=new Set(week.map(d=>toISODate(d.date)));if(weekISOs.has(todayISO)){setMobileSelectedISO(todayISO);return;}if(!weekISOs.has(mobileSelectedISO)){setMobileSelectedISO(toISODate(week[0]!.date));}},[isMobileLike,currentWeekStart,todayISO]);useEffect(()=>{if(!isMobileLike)return;const el=chipsScrollRef.current;if(!el)return;const t=window.setTimeout(()=>{const week=buildWeekGridDays(currentWeekStart);const monday=week.find(gd=>gd.date.getDay()===1);const friday=week.find(gd=>gd.date.getDay()===5);if(!monday||!friday)return;const monIso=toISODate(monday.date);const friIso=toISODate(friday.date);const monBtn=document.getElementById(`daychip-${monIso}`);const friBtn=document.getElementById(`daychip-${friIso}`);if(!monBtn||!friBtn)return;const containerRect=el.getBoundingClientRect();const monRect=monBtn.getBoundingClientRect();if(monRect.left<containerRect.left+8){el.scrollLeft+=monRect.left-(containerRect.left+8);}const friRect2=friBtn.getBoundingClientRect();if(friRect2.right>containerRect.right-8){el.scrollLeft+=friRect2.right-(containerRect.right-8);}if(el.scrollLeft<0)el.scrollLeft=0;},0);return()=>window.clearTimeout(t);},[isMobileLike,currentWeekStart]);const scrollOuterToISO=(iso:string)=>{const container=mobileContentScrollRef.current;if(!container)return;const target=document.getElementById(`threeweek-day-${iso}`);if(!target)return;const cRect=container.getBoundingClientRect();const tRect=target.getBoundingClientRect();const delta=tRect.top-cRect.top;container.scrollTo({top:Math.max(0,container.scrollTop+delta-8),behavior:"smooth"});};useEffect(()=>{if(!isMobileLike)return;if(mobileViewMode!=="week")return;const id1=window.requestAnimationFrame(()=>{const id2=window.requestAnimationFrame(()=>{scrollOuterToISO(mobileSelectedISO);});return()=>window.cancelAnimationFrame(id2);});return()=>window.cancelAnimationFrame(id1);},[isMobileLike,mobileViewMode,mobileSelectedISO,currentWeekStart]);async function updateJobPartial(id:string,patch:Partial<PavingJob>){setJobs(prev=>prev.map(j=>j.id===id?{...j,...patch}:j));try{const{error}=await supabase!.from("paving_jobs").update({scheduled_date:patch.scheduled_date!==undefined?patch.scheduled_date:undefined,foreman:patch.foreman!==undefined?patch.foreman:undefined,is_done:typeof patch.is_done==="boolean"?patch.is_done:undefined,project_notes:patch.project_notes!==undefined?patch.project_notes:undefined,project_id:patch.project_id!==undefined?patch.project_id:undefined,project_name_snapshot:patch.project_name_snapshot!==undefined?patch.project_name_snapshot:undefined,job_color_hex:patch.job_color_hex!==undefined?patch.job_color_hex:undefined}).eq("id",id);if(error)throw error;}catch(e){console.error("[paving] update error",e);void loadData();alert("Failed to update paving job. Changes may not be saved.");}}async function applyProjectColorToJobs(projectId:string,colorHex:string){const next=normalizeHex6(colorHex)||normalizeHex6(DEFAULT_JOB_COLOR);const prev=normalizeHex6(getCurrentProjectColor(projectId))||normalizeHex6(DEFAULT_JOB_COLOR);setJobs(p=>p.map(j=>j.project_id===projectId?{...j,job_color_hex:next}:j));try{const{error}=await supabase!.from("paving_jobs").update({job_color_hex:next}).eq("project_id",projectId);if(error)throw error;if(prev&&next&&prev!==next){const projectName=getProjectName(projectId);const colorEntry:PavingLogEntry={id:cryptoRandomId(),at:new Date().toISOString(),actor:actor??null,jobId:`project:${projectId}`,jobTitle:projectName||"Project",action:"COLOR_CHANGE",fromValue:prev,toValue:next,source:"local",projectId,projectName:projectName||null};pushLog(colorEntry);void persistLog(colorEntry).catch(()=>{});}}catch(e){console.error("[paving] update project color error",e);void loadData();alert("Failed to update color for paving jobs. Colors may not be saved.");}}const onDragEnd=async(result:DropResult)=>{const{destination,source,draggableId}=result;if(!destination)return;if(destination.droppableId===source.droppableId&&destination.index===source.index)return;if(!draggableId.startsWith("paving-job:"))return;const jobId=draggableId.slice("paving-job:".length);const job=jobs.find(j=>j.id===jobId);if(!job)return;const destId=destination.droppableId;const destDate=parseDayFromDroppable(destId);const beforeDate=job.scheduled_date;const jobTitle=getJobDisplayName(job);if(destId==="paving-unassigned"){if(!job.is_done&&beforeDate!==null){await updateJobPartial(job.id,{scheduled_date:null});const at=new Date().toISOString();const fromVal=formatDayLabel(beforeDate);const toVal=formatDayLabel(null);const moveEntry:PavingLogEntry={id:cryptoRandomId(),at,actor:actor??null,jobId:job.id,jobTitle,action:"MOVE",fromValue:fromVal,toValue:toVal,source:"local"};pushLog(moveEntry);void persistLog(moveEntry).catch(()=>{});}return;}if(destDate&&!job.is_done&&beforeDate!==destDate){await updateJobPartial(job.id,{scheduled_date:destDate});const at=new Date().toISOString();const fromVal=formatDayLabel(beforeDate);const toVal=formatDayLabel(destDate);const moveEntry:PavingLogEntry={id:cryptoRandomId(),at,actor:actor??null,jobId:job.id,jobTitle,action:"MOVE",fromValue:fromVal,toValue:toVal,source:"local"};pushLog(moveEntry);void persistLog(moveEntry).catch(()=>{});}};const handleJobDoneChange=async(jobId:string,checked:boolean)=>{const job=jobs.find(j=>j.id===jobId);await updateJobPartial(jobId,{is_done:checked});if(!job)return;const jobTitle=getJobDisplayName(job);const at=new Date().toISOString();const fromVal=checked?"Incomplete":"Complete";const toVal=checked?"Complete":"Incomplete";const doneEntry:PavingLogEntry={id:cryptoRandomId(),at,actor:actor??null,jobId,jobTitle,action:checked?"MARK_DONE":"MARK_UNDONE",fromValue:fromVal,toValue:toVal,source:"local"};pushLog(doneEntry);void persistLog(doneEntry).catch(()=>{});};const handleDeleteJob=async(job:PavingJob)=>{const jobTitle=getJobDisplayName(job);const beforeDate=job.scheduled_date;const projectRef=job.project??getProjectById(job.project_id);const hasProjectRef=!!projectRef;const hasOtherIncompleteForProject=jobs.some(j=>j.id!==job.id&&j.project_id===job.project_id&&!j.is_done);const at=new Date().toISOString();const fromVal=formatDayLabel(beforeDate);const toVal="Deleted";const deleteEntry:PavingLogEntry={id:cryptoRandomId(),at,actor:actor??null,jobId:job.id,jobTitle,action:"DELETE",fromValue:fromVal,toValue:toVal,source:"local"};pushLog(deleteEntry);try{await persistLog(deleteEntry);}catch(e){console.error("[paving logs] delete log persist failed (continuing)",e);}const{error:deleteError}=await supabase!.from("paving_jobs").delete().eq("id",job.id);if(deleteError){console.error("[paving] delete job error",deleteError);alert("Failed to delete paving job. Please refresh and try again.");void loadData();return;}setJobs(prev=>prev.filter(j=>j.id!==job.id));if(!hasProjectRef||job.is_done||hasOtherIncompleteForProject)return;try{const projectName=projectRef?.name??job.project_name_snapshot??null;const payload:any={project_id:job.project_id,scheduled_date:null,foreman:null,is_done:false,project_notes:null,project_name_snapshot:projectName};const{data,error:insertError}=await supabase!.from("paving_jobs").insert(payload).select("id, project_id, scheduled_date, foreman, project_notes, is_done, project_name_snapshot").single();if(insertError)throw insertError;const newJob:PavingJob={id:data.id,project_id:data.project_id,scheduled_date:data.scheduled_date,foreman:data.foreman,is_done:data.is_done??false,project_notes:data.project_notes??null,project_name_snapshot:data.project_name_snapshot??projectName??null,project:projectRef?{...projectRef}:projectName&&job.project_id?{id:job.project_id,name:projectName,capacity:null,description:null}:undefined};setJobs(prev=>[...prev,newJob]);const placeholderTitle=getJobDisplayName(newJob);const at2=new Date().toISOString();const addEntry:PavingLogEntry={id:cryptoRandomId(),at:at2,actor:actor??null,jobId:newJob.id,jobTitle:placeholderTitle,action:"ADD",fromValue:"Placeholder created",toValue:formatDayLabel(null),source:"local"};pushLog(addEntry);void persistLog(addEntry).catch(()=>{});}catch(e){console.error("[paving] placeholder paving job create failed",e);}};const monthLabel=currentMonth.toLocaleDateString(undefined,{month:"long",year:"numeric"});const handleEditProjectColorChange=(hex:string)=>{const normalized=hex.toLowerCase();if(normalized===DARK_GRAY_HEX){alert("Dark gray is reserved for completed jobs. Please choose another color.");return;}setEditProjectColorHex(hex);};async function handleCreateJobSave(){const selectedColor=editProjectColorHex||DEFAULT_JOB_COLOR;if(editingJob){setCreateSaving(true);setCreateErr(null);try{const projectId=createProjectId||editingJob.project_id;const proj=projectId?getProjectById(projectId):undefined;const patch:Partial<PavingJob>={scheduled_date:createDate||null,foreman:createForeman.trim()||null,project_id:projectId,project_notes:createProjectNotes.trim()||null,project_name_snapshot:proj?.name??editingJob.project_name_snapshot??null,project:proj?{...proj}:editingJob.project??undefined};await updateJobPartial(editingJob.id,patch);if(projectId){await applyProjectColorToJobs(projectId,selectedColor);}setEditingJob(null);setCreateOpen(false);}catch(e:any){console.error("[paving] edit job error",e);setCreateErr(e?.message??"Failed to update paving job.");}finally{setCreateSaving(false);}return;}if(!createProjectId){setCreateErr("Please select a project.");return;}setCreateSaving(true);setCreateErr(null);const proj=getProjectById(createProjectId);const payload={project_id:createProjectId,scheduled_date:createDate||null,foreman:createForeman.trim()||null,project_notes:createProjectNotes.trim()||null,is_done:false,project_name_snapshot:proj?.name??null,job_color_hex:selectedColor};try{const{data,error}=await supabase!.from("paving_jobs").insert(payload).select("id, project_id, scheduled_date, foreman, project_notes, is_done, project_name_snapshot, job_color_hex").single();if(error)throw error;const proj2=getProjectById(data.project_id);const newJob:PavingJob={id:data.id,project_id:data.project_id,scheduled_date:data.scheduled_date,foreman:data.foreman,is_done:data.is_done??false,project_notes:data.project_notes??null,project_name_snapshot:data.project_name_snapshot??proj2?.name??null,project:proj2?{...proj2}:undefined,job_color_hex:data.job_color_hex??selectedColor};setJobs(prev=>[...prev,newJob]);await applyProjectColorToJobs(createProjectId,selectedColor);setCreateOpen(false);const jobTitle=getJobDisplayName(newJob);const at=new Date().toISOString();const addEntry:PavingLogEntry={id:cryptoRandomId(),at,actor:actor??null,jobId:newJob.id,jobTitle,action:"ADD",fromValue:"New job",toValue:formatDayLabel(newJob.scheduled_date),source:"local"};pushLog(addEntry);void persistLog(addEntry).catch(()=>{});}catch(e:any){console.error("[paving] create job error",e);setCreateErr(e?.message??"Failed to create paving job.");}finally{setCreateSaving(false);}}const handleCreateProjectSelect=async(value:string)=>{if(value===NEW_PROJECT_OPTION){try{const newProj=await openCreateProject();if(newProj){setProjects(prev=>[...prev,newProj]);await loadData();setCreateOpen(false);setEditingJob(null);setCreateProjectId("");setCreateErr(null);}else{setCreateProjectId("");}}catch(e:any){console.error("[paving] create project from job error",e);setCreateErr(e?.message??"Failed to create project from paving job flow. Please try again.");}return;}setCreateProjectId(value);};const handleSendScheduleToForemen=async()=>{if(sendingSchedule)return;setSendingSchedule(true);setSendScheduleError(null);try{const month=currentMonth.getMonth()+1;const year=currentMonth.getFullYear();const{error}=await supabase!.functions.invoke("send-paving-schedule",{body:{month,year}});if(error)throw error;alert("Paving schedule PDF is being sent via SMS to all foremen listed in this month's jobs.");}catch(e:any){console.error("[paving] send schedule error",e);const msg=e?.message??"Failed to send schedule. Please try again.";setSendScheduleError(msg);alert(msg);}finally{setSendingSchedule(false);}};const handleDownload3WeekSchedule=async()=>{if(downloadingSchedule||loading)return;setDownloadScheduleError(null);setDownloadingSchedule(true);setDownloadKind("3week");try{const start=startOfWeekMonday(new Date());const startISO=toISODate(start);await downloadPavingSchedulePdf({startISO,weeks:3,jobs,getJobDisplayName,titleOverride:"Paving Schedule - Next 3 Weeks"});}catch(e:any){console.error("[paving] download 3-week PDF error",e);const msg=e?.message??"Failed to download 3-week schedule. Please try again.";setDownloadScheduleError(msg);alert(msg);}finally{setDownloadingSchedule(false);setDownloadKind(null);}};const handleDownloadMonthSchedule=async()=>{if(downloadingSchedule||loading)return;setDownloadScheduleError(null);setDownloadingSchedule(true);setDownloadKind("month");try{const month=currentMonth.getMonth()+1;// 1-12
await downloadPavingSchedulePdf({month,year:currentMonth.getFullYear(),jobs,getJobDisplayName,titleOverride:`Paving Schedule - ${monthLabel}`});}catch(e:any){console.error("[paving] download month PDF error",e);const msg=e?.message??"Failed to download month schedule. Please try again.";setDownloadScheduleError(msg);alert(msg);}finally{setDownloadingSchedule(false);setDownloadKind(null);}};const mobileMonthLabel=useMemo(()=>{const d=currentWeekStart;return`${monthShort(d)} ${d.getFullYear()}`;},[currentWeekStart]);const mobileDayChips=useMemo(()=>{return weekGridDays.map(gd=>{const iso=toISODate(gd.date);const selected=iso===mobileSelectedISO;const isToday=iso===todayISO;return{iso,top:dowShort(gd.date).replace(".",""),bottom:String(gd.date.getDate()),selected,isToday};});},[weekGridDays,mobileSelectedISO,todayISO]);const handleMobileAdd=()=>{openCreateJob(mobileSelectedISO||null);};const threeWeekLabel=useMemo(()=>{const start=currentWeekStart;const end=addDays(currentWeekStart,20);// 21 days total
return`${start.toLocaleDateString(undefined,{month:"short",day:"numeric"})} - ${end.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}`;},[currentWeekStart]);const mobileThreeWeekGroups=useMemo(()=>{const days:string[]=[];for(let i=0;i<21;i++)days.push(toISODate(addDays(currentWeekStart,i)));return days.map(iso=>{const list=(jobsByDate[iso]??[]).slice();list.sort((a,b)=>getJobDisplayName(a).localeCompare(getJobDisplayName(b)));return{iso,label:formatLongDay(iso),jobs:list};});},[currentWeekStart,jobsByDate]);const allThreeWeeksEmpty=useMemo(()=>mobileThreeWeekGroups.every(g=>g.jobs.length===0),[mobileThreeWeekGroups]);const mobileActionSend=async()=>{setMobileMenuOpen(false);await handleSendScheduleToForemen();};const mobileActionDl3=async()=>{setMobileMenuOpen(false);await handleDownload3WeekSchedule();};const mobileActionDlMonth=async()=>{setMobileMenuOpen(false);await handleDownloadMonthSchedule();};const mobileActionLogs=async()=>{setMobileMenuOpen(false);setShowLogs(open=>{const next=!open;if(next)void loadLogs();return next;});};const mobileActionLogout=async()=>{setMobileMenuOpen(false);await handleLogout();};const handleForemanChange=(jobId:string,value:string)=>{setJobs(prev=>prev.map(j=>j.id===jobId?{...j,foreman:value}:j));};const handleForemanBlur=async(jobId:string,value:string)=>{const trimmed=value.trim();await updateJobPartial(jobId,{foreman:trimmed||null});};const handleNotesChange=(jobId:string,value:string)=>{setJobs(prev=>prev.map(j=>j.id===jobId?{...j,project_notes:value}:j));};const handleNotesBlur=async(jobId:string,value:string)=>{const trimmed=value.trim();await updateJobPartial(jobId,{project_notes:trimmed||null});};return<div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* =========================
          MOBILE-LIKE (works in portrait + landscape)
         ========================= */}
      {isMobileLike&&<div className="flex flex-col min-h-0 h-full overflow-hidden">
          {/* Top blue app bar */}
          <div className="sticky top-0 z-40 bg-[#0a2a5e] text-white">
            <div className="px-0 pt-[calc(env(safe-area-inset-top)+10px)] pb-3">
              <div className="flex items-center justify-between gap-3 px-3 relative">
                <button ref={mobileMenuBtnRef}type="button"className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"aria-label={mobileMenuOpen?"Close menu":"Menu"}aria-expanded={mobileMenuOpen}onClick={()=>setMobileMenuOpen(v=>!v)}>
                  <span className="text-xl leading-none">
                    {mobileMenuOpen?"x":"Menu"}
                  </span>
                </button>
                {mobileMenuOpen&&<>
                    <div className="fixed inset-0 z-40 bg-black/30"/>
                    <div ref={mobileMenuPanelRef}className="absolute left-3 top-[48px] z-50 w-[240px] rounded-xl border border-white/10 bg-[#0a2a5e] shadow-xl overflow-hidden"role="menu"aria-label="Paving schedule menu">
                      <div className="px-3 py-2 text-[12px] font-semibold text-white/90 border-b border-white/10">
                        Options
                      </div>
                      <div className="py-1">
                        <button type="button"role="menuitem"className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-60"onClick={mobileActionSend}disabled={sendingSchedule||loading}>
                          {sendingSchedule?"Sending...":"Send Schedule"}
                        </button>
                        <button type="button"role="menuitem"className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-60"onClick={mobileActionDl3}disabled={downloadingSchedule||loading}>
                          {downloadingSchedule&&downloadKind==="3week"?"Downloading...":"Download 3 week"}
                        </button>
                        <button type="button"role="menuitem"className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-60"onClick={mobileActionDlMonth}disabled={downloadingSchedule||loading}>
                          {downloadingSchedule&&downloadKind==="month"?"Downloading...":"Download Month"}
                        </button>
                        <button type="button"role="menuitem"className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10"onClick={mobileActionLogs}>
                          Change logs
                        </button>
                        <div className="my-1 border-t border-white/10"/>
                        <button type="button"role="menuitem"className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10"onClick={mobileActionLogout}>
                          Logout
                        </button>
                      </div>
                    </div>
                  </>}
                <button type="button"className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"aria-label="Add paving job"onClick={handleMobileAdd}disabled={loading}>
                  +
                </button>
              </div>
            </div>
          </div>
          {/* Date strip container */}
          <div className="sticky top-[74px] z-30 bg-white border-b">
            <div className="px-0">
              <div className="flex items-center gap-2 py-2 px-3">
                <button className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-gray-50"onClick={()=>setCurrentWeekStart(prev=>addDays(prev,-7))}aria-label="Previous week">
                  {"<-"}
                </button>
                <div className="text-sm font-semibold">{mobileMonthLabel}</div>
                <button className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-gray-50"onClick={()=>setCurrentWeekStart(prev=>addDays(prev,7))}aria-label="Next week">
                  {"->"}
                </button>
                <div className="flex-1"/>
                <button type="button"className="text-sm text-slate-600 underline underline-offset-2"onClick={()=>setMobileViewMode(m=>m==="agenda"?"week":"agenda")}>
                  {mobileViewMode==="agenda"?"3 Week Schedule":"Agenda"}
                </button>
              </div>
              {/* OK: chips */}
              <div className="px-1 pb-2">
                <div ref={chipsScrollRef}className="flex gap-2 overflow-x-auto [-webkit-overflow-scrolling:touch]">
                  {mobileDayChips.map(c=><button id={`daychip-${c.iso}`}key={c.iso}type="button"onClick={()=>setMobileSelectedISO(c.iso)}className={["flex min-w-[54px] flex-col items-center justify-center rounded-lg border px-2 py-2",c.selected?"border-[#0a2a5e] bg-[#0a2a5e] text-white":"border-gray-200 bg-white text-slate-800 hover:bg-gray-50",c.isToday&&!c.selected?"ring-1 ring-blue-300":""].join(" ")}aria-pressed={c.selected}>
                      <div className="text-[11px] font-semibold opacity-80">
                        {c.top}
                      </div>
                      <div className="text-sm font-bold leading-tight">
                        {c.bottom}
                      </div>
                    </button>)}
                </div>
              </div>
            </div>
          </div>
          {/* OK: Mobile content area (THIS is the only scroller) */}
          <div ref={mobileContentScrollRef}className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] pb-[calc(env(safe-area-inset-bottom)+12px)] px-0">
            {sendScheduleError&&<div className="mx-0 my-3 rounded-none border-y border-yellow-200 bg-yellow-50 text-yellow-800 text-xs px-3 py-2">
                {sendScheduleError}
              </div>}
            {downloadScheduleError&&<div className="mx-0 my-3 rounded-none border-y border-yellow-200 bg-yellow-50 text-yellow-800 text-xs px-3 py-2">
                {downloadScheduleError}
              </div>}
            {loading&&<div className="px-3 py-4 text-sm">Loading paving schedule...</div>}
            {errorMsg&&<div className="px-3 py-4 mx-0 my-3 rounded-none border-y border-red-200 bg-red-50 text-red-700 text-sm">
                {errorMsg}
              </div>}
            {/* Agenda view */}
            {!loading&&mobileViewMode==="agenda"&&<div className="px-2 pt-3">
                <div className="text-xs text-slate-500 mb-2 px-1">
                  {todayISO===mobileSelectedISO?"Today - ":""}
                  {mobileSelectedDateLabel}
                </div>
                <div className="space-y-2">
                  {mobileAgendaJobs.length===0?<div className="rounded-md border bg-white p-3 text-sm text-slate-500">
                      No paving jobs scheduled.
                      <div className="mt-2">
                        <button type="button"className="rounded-md bg-[#0a2a5e] px-3 py-2 text-xs font-medium text-white hover:opacity-90"onClick={handleMobileAdd}>
                          Add job
                        </button>
                      </div>
                    </div>:mobileAgendaJobs.map(job=>{const title=getJobDisplayName(job);const color=job.is_done?DARK_GRAY_HEX:job.job_color_hex??DEFAULT_JOB_COLOR;const bg=safeHexToRgba(color,0.12);return<button key={job.id}type="button"className="w-full text-left rounded-md border px-3 py-3 shadow-sm active:scale-[0.99]"style={{backgroundColor:bg}}onClick={()=>openEditJob(job)}>
                          <div className="flex items-start gap-3">
                            <div className="pt-0.5">
                              <div className="h-2.5 w-2.5 rounded-full"style={{backgroundColor:color}}/>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-sm truncate">
                                {title}
                              </div>
                              {(job.foreman||job.project_notes)&&<div className="mt-1 text-xs text-slate-600 space-y-1">
                                  {job.foreman&&<div className="truncate">
                                      <span className="font-medium">
                                        Foreman:
                                      </span>{" "}
                                      {job.foreman}
                                    </div>}
                                  {job.project_notes&&<div className="line-clamp-2">
                                      <span className="font-medium">
                                        Notes:
                                      </span>{" "}
                                      {job.project_notes}
                                    </div>}
                                </div>}
                              <div className="mt-2 flex items-center gap-3 flex-wrap">
                                <label className="inline-flex items-center gap-2 text-xs text-slate-700"onClick={e=>e.stopPropagation()}>
                                  <input type="checkbox"checked={job.is_done}onChange={e=>handleJobDoneChange(job.id,e.target.checked)}/>
                                  Done
                                </label>
                                {!!job.scheduled_date&&<button type="button"className="text-xs text-blue-700 underline underline-offset-2"onClick={e=>{e.preventDefault();e.stopPropagation();openRepeatJob(job,job.scheduled_date!);}}>
                                    Repeat
                                  </button>}
                                <button type="button"className="text-xs text-red-600 underline underline-offset-2"onClick={e=>{e.preventDefault();e.stopPropagation();void handleDeleteJob(job);}}>
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        </button>;})}
                </div>
                <div className="h-6"/>
              </div>}
            {/* 3-week view */}
            {!loading&&mobileViewMode==="week"&&<div className="px-2 pt-3">
                <div className="text-xs text-slate-500 mb-2 px-1">
                  3 Weeks: {threeWeekLabel}
                </div>
                {allThreeWeeksEmpty&&<div className="mb-3 rounded-md border bg-white p-3 text-sm text-slate-500">
                    No paving jobs scheduled in the next 3 weeks.
                  </div>}
                <div className="space-y-3">
                  {mobileThreeWeekGroups.map(group=><div key={group.iso}id={`threeweek-day-${group.iso}`}className="space-y-2">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div className="text-xs font-semibold text-slate-700 min-w-0">
                          {group.label}
                        </div>
                        <button type="button"className="shrink-0 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-gray-50 active:scale-[0.99]"onClick={()=>openCreateJob(group.iso)}aria-label={`Add new paving job for ${group.label}`}>
                          Add new job
                        </button>
                      </div>
                      {group.jobs.length===0?<div className="rounded-md border bg-white px-3 py-2 text-sm text-slate-500">
                          No jobs.
                        </div>:<div className="space-y-2">
                          {group.jobs.map(job=>{const title=getJobDisplayName(job);const color=job.is_done?DARK_GRAY_HEX:job.job_color_hex??DEFAULT_JOB_COLOR;const bg=safeHexToRgba(color,0.12);return<button key={job.id}type="button"className="w-full text-left rounded-md border px-3 py-3 shadow-sm active:scale-[0.99]"style={{backgroundColor:bg}}onClick={()=>openEditJob(job)}>
                                <div className="flex items-start gap-3">
                                  <div className="pt-0.5">
                                    <div className="h-2.5 w-2.5 rounded-full"style={{backgroundColor:color}}/>
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-sm truncate">
                                      {title}
                                    </div>
                                    {(job.foreman||job.project_notes)&&<div className="mt-1 text-xs text-slate-600 space-y-1">
                                        {job.foreman&&<div className="truncate">
                                            <span className="font-medium">
                                              Foreman:
                                            </span>{" "}
                                            {job.foreman}
                                          </div>}
                                        {job.project_notes&&<div className="line-clamp-2">
                                            <span className="font-medium">
                                              Notes:
                                            </span>{" "}
                                            {job.project_notes}
                                          </div>}
                                      </div>}
                                    <div className="mt-2 flex items-center gap-3 flex-wrap">
                                      <label className="inline-flex items-center gap-2 text-xs text-slate-700"onClick={e=>e.stopPropagation()}>
                                        <input type="checkbox"checked={job.is_done}onChange={e=>handleJobDoneChange(job.id,e.target.checked)}/>
                                        Done
                                      </label>
                                      {!!job.scheduled_date&&<button type="button"className="text-xs text-blue-700 underline underline-offset-2"onClick={e=>{e.preventDefault();e.stopPropagation();openRepeatJob(job,job.scheduled_date!);}}>
                                          Repeat
                                        </button>}
                                      <button type="button"className="text-xs text-red-600 underline underline-offset-2"onClick={e=>{e.preventDefault();e.stopPropagation();void handleDeleteJob(job);}}>
                                        Delete
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </button>;})}
                        </div>}
                    </div>)}
                </div>
                <div className="h-6"/>
              </div>}
          </div>
        </div>}
      {/* =========================
          DESKTOP
         ========================= */}
      {!isMobileLike&&<>
          <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-200 px-2 md:px-0 py-2 mb-2 flex-shrink-0">
            <div className="flex items-start md:items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm md:text-lg font-semibold truncate">
                  Paving Division Schedule
                </h2>
                <p className="text-xs md:text-sm text-gray-600">
                  Monthly view. Drag projects with incomplete paving jobs onto a
                  day, edit the foreman, and mark jobs done when complete.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs md:text-sm flex-wrap justify-end">
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  <button className="px-2 py-1 rounded-md border bg-white hover:bg-gray-50"onClick={()=>setCurrentMonth(prev=>startOfMonth(new Date(prev.getFullYear(),prev.getMonth()-1,1)))}>
                    {"< Previous month"}
                  </button>
                  <div className="font-medium whitespace-nowrap">
                    {monthLabel}
                  </div>
                  <button className="px-2 py-1 rounded-md border bg-white hover:bg-gray-50"onClick={()=>setCurrentMonth(prev=>startOfMonth(new Date(prev.getFullYear(),prev.getMonth()+1,1)))}>
                    {"Next month >"}
                  </button>
                  <button type="button"onClick={handleSendScheduleToForemen}disabled={sendingSchedule||loading}className="px-3 py-1 rounded-md bg-[#0a2a5e] text-white text-xs md:text-sm font-medium disabled:opacity-60 hover:opacity-90">
                    {sendingSchedule?"Sending...":"Send Schedule"}
                  </button>
                  <button type="button"onClick={handleDownload3WeekSchedule}disabled={downloadingSchedule||loading}className="px-3 py-1 rounded-md bg-[#0a2a5e] text-white text-xs md:text-sm font-medium disabled:opacity-60 hover:opacity-90">
                    {downloadingSchedule&&downloadKind==="3week"?"Downloading...":"Download 3-week schedule"}
                  </button>
                  <button type="button"onClick={handleDownloadMonthSchedule}disabled={downloadingSchedule||loading}className="px-3 py-1 rounded-md bg-[#0a2a5e] text-white text-xs md:text-sm font-medium disabled:opacity-60 hover:opacity-90">
                    {downloadingSchedule&&downloadKind==="month"?"Downloading...":"Download Month Schedule"}
                  </button>
                </div>
                <button className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90 whitespace-nowrap"onClick={async()=>{setShowLogs(open=>{const next=!open;if(next)void loadLogs();return next;});}}>
                  Change logs
                </button>
                <button type="button"onClick={handleLogout}className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90 whitespace-nowrap">
                  Log out
                </button>
              </div>
            </div>
          </div>
          {sendScheduleError&&<div className="mb-2 rounded-md border bg-yellow-50 text-yellow-800 text-xs px-3 py-2">
              {sendScheduleError}
            </div>}
          {downloadScheduleError&&<div className="mb-2 rounded-md border bg-yellow-50 text-yellow-800 text-xs px-3 py-2">
              {downloadScheduleError}
            </div>}
          {loading&&<div className="p-4 text-sm">Loading paving schedule...</div>}
          {errorMsg&&<div className="p-4 mb-2 rounded-md border bg-red-50 text-red-700 text-sm">
              {errorMsg}
            </div>}
          {!loading&&<DragDropContext onDragEnd={onDragEnd}>
              <div className="flex flex-1 gap-4 overflow-hidden">
                <UnscheduledJobsPanel jobs={unassignedJobs}getJobDisplayName={getJobDisplayName}onCreateJob={()=>openCreateJob(null)}title="Incomplete & unscheduled paving jobs"emptyMessage="No unscheduled paving jobs."droppableId="paving-unassigned"draggableType="PAVING_PROJECT"draggablePrefix="paving-job:"/>
                <div className="flex-1 min-w-0">
                  <PavingCalendarGrid weekdayLabels={["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]}gridDays={monthGridDays}jobsByDate={jobsByDate}todayISO={todayISO}getJobDisplayName={getJobDisplayName}onOpenCreateJob={dateStr=>openCreateJob(dateStr)}onOpenEditJob={openEditJob}onDeleteJob={handleDeleteJob}onRepeatJob={openRepeatJob}onJobDoneChange={handleJobDoneChange}onForemanChange={handleForemanChange}onForemanBlur={handleForemanBlur}onNotesChange={handleNotesChange}onNotesBlur={handleNotesBlur}/>
                </div>
              </div>
            </DragDropContext>}
        </>}
      <CreatePavingJobModal open={createOpen}projects={projects}projectId={createProjectId}date={createDate}foreman={createForeman}foremanOptions={foremen}error={createErr}saving={createSaving}newProjectOptionValue={NEW_PROJECT_OPTION}onClose={closeCreateJob}onProjectSelect={handleCreateProjectSelect}onDateChange={setCreateDate}onForemanChange={setCreateForeman}onSave={handleCreateJobSave}isEdit={!!editingJob}colorHex={editProjectColorHex}onColorChange={handleEditProjectColorChange}projectNotes={createProjectNotes}onProjectNotesChange={setCreateProjectNotes}/>
      <CreateProjectDialog open={isCreateProjectOpen}onComplete={handleCreateProjectComplete}onCancel={handleCreateProjectCancel}foremanOptions={foremen}initialPavingJobDate={createDate}pavingJobNotes={createProjectNotes}onPavingJobNotesChange={setCreateProjectNotes}pavingJobColorHex={editProjectColorHex}onPavingJobColorChange={handleEditProjectColorChange}/>
      {repeatDraft&&<div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-3 sm:p-4">
          <div className="w-full max-w-md min-w-0 overflow-hidden rounded-xl bg-white p-4 shadow-xl">
            <div className="mb-3">
              <h3 className="text-lg font-semibold">Repeat paving job</h3>
              <p className="mt-1 text-sm text-gray-600">
                Create copies of this job across multiple days.
              </p>
            </div>
            <div className="space-y-3 min-w-0">
              <div className="rounded-md border bg-gray-50 px-3 py-2 text-sm min-w-0">
                <div className="break-words">
                  <span className="font-medium">Project:</span>{" "}
                  {getJobDisplayName(repeatDraft.sourceJob)}
                </div>
                <div>
                  <span className="font-medium">Starting from:</span>{" "}
                  {repeatDraft.sourceDate}
                </div>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Repeat through
                </label>
                <div className="w-full min-w-0 overflow-hidden rounded-md border bg-white">
                  <input type="date"min={repeatDraft.sourceDate}value={repeatForm.endDate}onChange={e=>setRepeatForm(prev=>({...prev,endDate:e.target.value}))}className="block w-full min-w-0 max-w-full border-0 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200"style={{WebkitAppearance:"none",appearance:"none"}}/>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox"checked={repeatForm.skipWeekends}onChange={e=>setRepeatForm(prev=>({...prev,skipWeekends:e.target.checked}))}/>
                Skip weekends
              </label>
              {repeatErr&&<div className="rounded-md border bg-red-50 px-3 py-2 text-sm text-red-700">
                  {repeatErr}
                </div>}
            </div>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <button type="button"onClick={closeRepeatJob}disabled={repeatSaving}className="w-full rounded-md border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-60 sm:w-auto">
                Cancel
              </button>
              <button type="button"onClick={handleConfirmRepeat}disabled={repeatSaving}className="w-full rounded-md bg-[#0a2a5e] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 sm:w-auto">
                {repeatSaving?"Creating...":"Create repeats"}
              </button>
            </div>
          </div>
        </div>}
      <ChangeLogsDrawer open={showLogs}onClose={()=>setShowLogs(false)}title="Paving change logs"logs={filteredPavingLogItems}filterControl={<>
            <span>Project:</span>
            <select className="border rounded-md px-2 py-1 text-[11px] outline-none focus:ring focus:ring-blue-200"value={logFilterProjectName}onChange={e=>setLogFilterProjectName(e.target.value)}>
              <option value="">All projects</option>
              {projectNameOptions.map(name=><option key={name}value={name}>
                  {name}
                </option>)}
            </select>
          </>}/>
    </div>;}
