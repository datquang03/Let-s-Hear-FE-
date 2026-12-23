import {useEffect,useRef,useState} from "react";
import {ArrowLeft,Check,ChevronRight,Disc3,LoaderCircle,Music2,Plus,Search,X} from "lucide-react";
import {toast} from "sonner";
import albumApi from "../services/albumApi";
import songApi from "../services/songApi";
import {searchApi,validTerm} from "../services/searchApi";
import {getMediaUrl} from "../utils/mediaUrl";
import {formatPlaybackTime} from "../utils/formatPlaybackTime";
import "./roomPicker.css";

const size=20;
async function lookup(query,albumId,browseAlbums,page,signal){
  const params={page,limit:size};
  if(albumId || (!query && !browseAlbums)){
    const result=albumId?await songApi.getSongsByAlbum(albumId,params,{signal}):
      await songApi.getAllSongs(params,{signal});
    return {songs:result.data,pages:result.pagination?.pages||1,total:result.pagination?.total};
  }
  if(!query) return {albums:(await albumApi.list(signal)).data};
  const {data}=await searchApi.find(query,false,signal,size);
  return {songs:data.songs||[],albums:data.albums||[]};
}

// Keep both tabs in one result for the lifetime of this dialog.
function usePickerResults(query,albumId,browseAlbums,page){
  const [cache,save]=useState(new Map());
  const key=albumId?"album:"+albumId+":"+page:query?"search:"+query:browseAlbums?"albums":"songs:"+page;
  const result=cache.get(key);
  const invalid=query&&!validTerm(query);
  useEffect(()=>{
    if(result || invalid) return;
    const controller=new AbortController();
    const {signal}=controller;
    const timer=setTimeout(async()=>{
      let value;
      try {value=await lookup(query,albumId,browseAlbums,page,signal);}
      catch {value={error:true};}
      if(signal.aborted) return;
      save(old=>{
        const next=new Map(old);
        if(next.size>=16) next.delete(next.keys().next().value);
        next.set(key,value);
        return next;
      });
    },query&&!albumId?230:0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[query,albumId,browseAlbums,page,key,result,invalid]);
  return {result,invalid,key,retry:()=>save(old=>{
    const next=new Map(old);
    next.delete(key);
    return next;
  })};
}

function Cover({item,album}){
  const [broken,fail]=useState(false);
  const src=getMediaUrl(item.coverImage);
  return src&&!broken?<img src={src} loading="lazy" alt="" onError={()=>fail(true)}/>:
    <span className="rp-cover">{album?<Disc3 size={22}/>:<Music2 size={20}/>}</span>;
}

export default function RoomPicker({listening}){
  const [text,setText]=useState("");
  const [albums,select]=useState(false);
  const [preview,inspect]=useState(null);
  const [page,setPage]=useState(1);
  const [pending,setPending]=useState("");
  const [added,mark]=useState([]);
  const [notice,announce]=useState("");
  const input=useRef(null);
  const query=text.trim().replace(/\s+/g," ");
  const {result,invalid,key,retry}=usePickerResults(query,preview?._id,albums&&!query,page);
  const queue=listening.room.queue;
  const remaining=Math.max(0,100-queue.length);
  const albumRows=albums&&!preview;
  const all=albumRows?result?.albums:result?.songs;
  const pages=albumRows?Math.ceil((all?.length||0)/size):result?.pages;
  const rows=albumRows?all?.slice((page-1)*size,page*size):all;
  function edit(value){
    setText(value);setPage(1);announce("");
  }
  function switchMode(next){
    select(next);setPage(1);inspect(null);announce("");
    input.current?.focus();
  }
  async function add(item,album,id){
    if(pending||listening.busy||!remaining) return;
    setPending(id);
    announce("");
    try {
      const ok=album?await listening.command("ADD_ALBUM",{albumId:item._id}):
        await listening.command("ADD",{songId:item._id});
      if(ok){
        mark(old=>[...old,id]);
        const message=album?"Đã thêm album “"+item.name+"”":"Đã thêm “"+item.title+"”";
        announce(message);toast.success(message);
      } else announce("Chưa thêm được. Kiểm tra hàng đợi và thử lại.");
    } finally {setPending("");}
  }
  function action(item,album){
    const id=(album?"album:":"song:")+item._id;
    const done=added.includes(id);
    const label=done?"Đã thêm":album?"Thêm album":"Thêm";
    return <button className="rp-add" aria-label={label+" "+(album?item.name:item.title)}
      disabled={done||!!pending||listening.busy||!remaining} onClick={()=>add(item,album,id)}>
      {pending===id?<LoaderCircle className="ll-spin" size={15}/>:done?<Check size={15}/>:<Plus size={15}/>}{label}
    </button>;
  }
  return <>
    <div className="lr-picker-modes" role="group" aria-label="Loại nhạc">
      <button aria-pressed={!albums} onClick={()=>switchMode(false)}><Music2 size={16}/>Bài hát{query&&result?.songs?" · "+result.songs.length:""}</button>
      <button aria-pressed={albums} onClick={()=>switchMode(true)}><Disc3 size={17}/>Album{query&&result?.albums?" · "+result.albums.length:""}</button>
    </div>
    {preview?<div className="rp-preview">
      <button aria-label="Quay lại danh sách album" onClick={()=>{setPage(preview.page);inspect(null);}}><ArrowLeft size={18}/></button>
      <div><b>{preview.name}</b><small>{result?.total!=null?result.total+" bài hát":"Danh sách bài hát"}</small></div>
      {action(preview,true)}
    </div>:<div className="lr-search"><Search size={18}/>
      <input ref={input} type="search" autoComplete="off" aria-label={albums?"Tìm album":"Tìm bài hát"} maxLength={80}
        placeholder={albums?"Nhập tên album…":"Tên bài, nghệ sĩ, album…"} value={text} onChange={e=>edit(e.target.value)}/>
      {text && <button aria-label="Xóa tìm kiếm" onClick={()=>{edit("");input.current.focus();}}><X size={16}/></button>}
    </div>}
    <div className="rp-meta"><small>{preview?"Chọn từng bài hoặc cả album":query?"Kết quả tìm kiếm":albums?"Chọn tên album để xem bài":"Khám phá bài hát"}</small>
      <small>{remaining?"Còn "+remaining+" chỗ":"Hàng đợi đã đầy"}</small></div>
    <div className="rp-results" key={key+":"+albums+":"+page} data-lenis-prevent>
      {invalid?<p>Nhập ít nhất một chữ hoặc số.</p>:
        !result?<div role="status" aria-label="Đang tìm nhạc">{[1,2,3,4].map(n=><div key={n} className="lr-skeleton"/>)}</div>:
        result.error?<p role="alert">Chưa tải được danh sách. <button onClick={retry}>Thử lại</button></p>:
        !rows?.length?<div className="rp-empty"><Disc3/><p>{albumRows?"Không tìm thấy album.":"Không tìm thấy bài hát."}</p>
          {query&&!preview && <button onClick={()=>switchMode(!albums)}>{albums?"Tìm trong bài hát":"Tìm trong album"}</button>}</div>:
        rows.map(item=>{
          const queued=!albumRows && queue.some(entry=>entry.song===item._id);
          return <div className="lr-row" key={item._id}>
            <Cover item={item} album={albumRows}/>
            {albumRows?<button className="rp-album" onClick={()=>{inspect({...item,page});setPage(1);announce("");}}>
              <b>{item.name}</b><small>Xem bài hát <ChevronRight size={13}/></small></button>:
              <div><b title={item.title}>{item.title}</b>
                <small>{[item.artistDetails?.name||item.artist,item.album,item.durationSeconds?formatPlaybackTime(item.durationSeconds):null].filter(Boolean).join(" · ")}</small>
                {queued&&<small className="rp-queued">Có trong hàng đợi</small>}</div>}
            {action(item,albumRows)}
          </div>;
        })}
      {pages>1 && <div className="rp-pages">
        <button disabled={page<=1} onClick={()=>setPage(page-1)}>Trước</button>
        <small>{page} / {pages}</small>
        <button disabled={page>=pages} onClick={()=>setPage(page+1)}>Sau</button>
      </div>}
      {query&&!preview&&all?.length===size && <small>Hiển thị 20 kết quả đầu. Nhập thêm từ khóa để thu hẹp.</small>}
    </div>
    <small className="rp-feedback" role="status">{notice||(albums?"Thêm album sẽ đưa tất cả bài có thể phát vào hàng đợi theo thứ tự album.":"Bạn có thể thêm nhiều bài mà vẫn giữ kết quả tìm kiếm.")}</small>
  </>;
}
