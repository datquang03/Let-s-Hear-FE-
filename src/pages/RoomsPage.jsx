import {RecentRecaps} from "./PartyRecap";
import {useState} from "react";
import {Link} from "react-router-dom";
import {useSelector} from "react-redux";
import {ArrowUpRight,Clipboard,Crown,Disc3,Headphones,Heart,KeyRound,ListMusic,LoaderCircle,MessageCircle,Radio,Users} from "lucide-react";
import {MotionConfig} from "motion/react";
import {useMusicPlayer} from "../contexts/musicPlayerContext";
import {parseInvite} from "../contexts/roomClock";
import {useLoungeRooms} from "./useLoungeRooms";
import ActiveRoomsSection from "./RoomSessionCard";
import RoomStudio from "./RoomStudio";
import "./rooms.css";
import "./listeningLounge.css";

function RoomsHero(){
  return <header className="ll-hero">
    <div>
      <small className="lr-kicker"><Radio size={17}/> LET'S HEAR / SOCIAL AUDIO</small>
      <h1>Âm nhạc kết nối.<br/><em>Cảm xúc đồng điệu.</em></h1>
      <p>Mở phòng riêng, chia sẻ bài hát và trò chuyện cùng bạn bè.</p>
      <span><Users size={16}/> Tối đa 20 người mỗi phòng</span>
    </div>
    <div className="ll-vinyl" aria-hidden="true"><div className="lr-record"><Disc3/></div></div>
  </header>;
}

function CreateRoomCard({busy,enteringMode,create,issue}){
  const loading=enteringMode==="create";
  return <section>
    <Headphones/><h2>Tạo không gian nghe.</h2>
    <p>Chọn bài đầu tiên và mời những người bạn muốn nghe cùng.</p>
    <ul><li><Users/>20 người</li><li><Crown/>Quyền chủ phòng</li><li><KeyRound/>Lời mời riêng</li></ul>
    <button className="lr-primary" disabled={busy} onClick={create}>
      {loading?<>Đang tạo phòng<LoaderCircle className="ll-spin" size={18}/></>:<>Tạo phòng nghe<ArrowUpRight size={18}/></>}
    </button>
    {issue && <small role="alert">{issue}</small>}
  </section>;
}

function JoinRoomCard({busy,enteringMode,join,issue,reset}){
  const [code,setCode]=useState("");
  const [message,setMessage]=useState("");
  const pair=parseInvite(code);
  function edit(value){
    setCode(value);
    setMessage("");
    reset();
  }
  async function paste(){
    try {edit(await navigator.clipboard.readText());}
    catch {setMessage("Hãy dán lời mời trực tiếp vào ô nhập.");}
  }
  const warning=message || (code&&!pair?"Lời mời cần có ID phòng, dấu cách và mã 32 ký tự.":issue);
  return <form onSubmit={e=>{e.preventDefault();if(pair&&!busy) join(...pair);}}>
    <Users/><h2>Tham gia cùng bạn bè.</h2>
    <p>Dán đầy đủ ID phòng và mã riêng do chủ phòng gửi.</p>
    <div><label>
      <input type="password" autoComplete="off" value={code} onChange={e=>edit(e.target.value)}
        aria-invalid={!!warning} aria-label="ID phòng và mã mời" placeholder="Dán liên kết hoặc mã mời..."/>
      {navigator.clipboard?.readText && <button type="button" onClick={paste} aria-label="Dán lời mời"><Clipboard size={17}/></button>}
    </label>
      <button disabled={busy || !pair}>{enteringMode==="join"?<>Đang vào<LoaderCircle size={16} className="ll-spin"/></>:"Tham gia phòng"}</button>
    </div>
    {warning && <small role="alert">{warning}</small>}
  </form>;
}

function ListeningFeatures(){
  return <section className="ll-features" aria-label="Tính năng nghe chung">
    {[[Radio,"Nghe đồng bộ","Cùng nghe một bài, cùng một nhịp."],[ListMusic,"Bình chọn","Chọn bài tiếp theo trong hàng đợi."],
      [MessageCircle,"Trò chuyện","Nhắn tin ngay trong phòng."],[Heart,"Live Reactions","Thả cảm xúc trên ảnh bìa."]].map(([Icon,title,text])=>
      <div key={title}><Icon size={19}/><div><strong>{title}</strong><p>{text}</p></div></div>)}
  </section>;
}

function RoomsPageSkeleton({full=false}){
  return <div className="ll-loading" role="status" aria-label="Đang tải phòng">
    {full && <div className="ll-shimmer"/>}
    <div><i className="ll-shimmer"/><div><i className="ll-shimmer"/><i className="ll-shimmer"/>
      <span>{[1,2,3].map(n=><i key={n} className="ll-shimmer"/>)}</span></div></div>
    {full && <section><i className="ll-shimmer"/><i className="ll-shimmer"/></section>}
  </div>;
}

function Lobby({account,listening,initialized}){
  const lounge=useLoungeRooms(account);
  const [source,setSource]=useState("");
  const {rooms,error,refresh,pending}=lounge;
  const {busy,enter,enteringMode,issue}=listening;
  const state={busy:busy||!!pending,enteringMode};
  return <div className="ll-lounge">
    {!initialized?<RoomsPageSkeleton full/>:<>
      <RoomsHero/>
      {!account?<Link className="lr-primary" to="/login">Đăng nhập để nghe chung</Link>:<>
        {error && <button onClick={refresh}>Không tải được phòng · Thử lại</button>}
        {!rooms&&!error && <RoomsPageSkeleton/>}
        {!!rooms?.length && <ActiveRoomsSection {...{lounge,account,listening}} onReturn={setSource}/>}
        {!source && issue && <p role="alert">{issue}</p>}
        <div className="lr-actions">
          <CreateRoomCard {...state} create={()=>{setSource("create");void enter("");}} issue={source==="create"&&issue}/>
          <JoinRoomCard {...state} join={(...args)=>{setSource("join");void enter(...args);}}
            issue={source==="join"&&issue} reset={()=>setSource("edited")}/>
        </div>
        <RecentRecaps account={account}/>
        {rooms?.length===0 && <section className="ll-empty"><Disc3 size={36}/><div>
          <strong>Chưa có phòng nghe nào.</strong><p>Tạo phòng hoặc tham gia cùng bạn bè để bắt đầu.</p>
        </div></section>}
      </>}
      <ListeningFeatures/>
    </>}
  </div>;
}

function LiveStudioSkeleton(){
  return <div className="lr-studio ls-studio ls-loading" role="status" aria-label="Đang vào phòng nghe">
    <div className="lr-header"><i className="lr-skeleton"/></div>
    <div className="lr-grid" data-tab="0">
      <aside className="lr-panel lr-members">{[1,2,3,4].map(i=><div className="lr-row" key={i}><span className="lr-skeleton"/><i className="lr-skeleton"/></div>)}</aside>
      <div className="ls-center"><div className="lr-stage"><div className="lr-orbit"><div className="lr-cover lr-skeleton"/></div>
        <i className="lr-skeleton"/><i className="lr-skeleton"/></div></div>
      <aside className="ls-interactions">{[1,2,3,4,5].map(i=><i className="lr-skeleton" key={i}/>)}</aside>
    </div>
  </div>;
}

export default function RoomsPage(){
  const player=useMusicPlayer();
  const account=useSelector(s=>s.auth.currentUser?._id ?? s.auth.currentUser?.id);
  const initialized=useSelector(s=>s.auth.initialized);
  const room=player.listening.room;
  return <MotionConfig reducedMotion="user"><main className="rooms">
    {room?<RoomStudio key={room._id} player={player} account={account}/>:
      <>
        {player.listening.enteringMode && <LiveStudioSkeleton/>}
        <div hidden={!!player.listening.enteringMode}><Lobby key={account} {...{account,initialized}} listening={player.listening}/></div>
      </>}
  </main></MotionConfig>;
}
