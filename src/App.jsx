import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Search, Plus, Music2, LogIn, LogOut, Upload, Pencil, Trash2, X, Save, Headphones, KeyRound, MessageCircle, Send, UserRound, Camera, Globe } from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const OWNER_USER_ID = 'adda4e56-9431-4f5a-8c17-e104f7e375c2';
const KEYS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const NOTES = {'Db':'C♯','D♭':'C♯','Eb':'D♯','E♭':'D♯','Gb':'F♯','G♭':'F♯','Ab':'G♯','A♭':'G♯','Bb':'A♯','B♭':'A♯','H':'B'};
function transposeChord(chord, steps) {
  return chord.replace(/([A-G](?:#|b|♯|♭)?)/g, (root) => {
    const normalized = NOTES[root] || root;
    const i = KEYS.indexOf(normalized);
    return i < 0 ? root : KEYS[(i + steps + 120) % 12];
  });
}
function transposeText(text, steps) {
  if (!steps) return text;
  return text.split('\n').map(line => line.replace(/\[([A-G](?:#|b|♯|♭)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b|♯|♭)?)?)\]/g, (_, chord) => '[' + transposeChord(chord, steps) + ']')).join('\n');
}
function formatKey(key) {
  const isMinor = /m$/i.test(key || '');
  const root = (key || 'C').replace(/m$/i, '');
  return root + (isMinor ? 'm (Минорный)' : 'maj (Мажорный)');
}
function analyzeKeyCandidates(text) {
  const tokens = [...(text || '').matchAll(/\[([A-G](?:#|b|♯|♭)?(?:maj|min|m|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b|♯|♭)?)?)\]/gi)].map(match => match[1]);
  const chords = tokens.map(token => {
    const main = token.split('/')[0];
    const match = main.match(/^([A-G](?:#|b|♯|♭)?)(.*)$/i);
    if (!match) return null;
    const root = NOTES[match[1]] || match[1].replace('#', '♯').replace('b', '♭');
    const pitch = KEYS.indexOf(root);
    if (pitch < 0) return null;
    const suffix = match[2].toLowerCase();
    const quality = /dim/.test(suffix) ? 'dim' : /aug/.test(suffix) ? 'aug' : /^m(?!aj)|^min/.test(suffix) ? 'minor' : /sus/.test(suffix) ? 'sus' : 'major';
    return { pitch, quality };
  }).filter(Boolean);
  if (!chords.length) return [];
  const scales = { major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10] };
  const triads = { major: ['major','minor','minor','major','major','minor','dim'], minor: ['minor','dim','major','minor','minor','major','major'] };
  return KEYS.flatMap((root, rootIndex) => ['major','minor'].map(mode => {
    const scale = scales[mode];
    let score = 0;
    chords.forEach(({ pitch, quality }) => {
      const degree = (pitch - rootIndex + 12) % 12;
      const degreeIndex = scale.indexOf(degree);
      if (degreeIndex < 0) { score -= 1.1; return; }
      score += 2.2;
      const expected = triads[mode][degreeIndex];
      if (quality === expected) score += 1.35;
      else if (quality === 'sus') score += 0.25;
      else score -= 0.9;
      if (degreeIndex === 0) score += 1.1;
      if (degreeIndex === 4) score += 0.45;
    });
    score += Math.min(chords.filter(chord => chord.pitch === rootIndex).length, 3) * 0.35;
    return { key: root + (mode === 'minor' ? 'm' : ''), score, total: chords.length };
  })).sort((a, b) => b.score - a.score).slice(0, 3);
}
function transposeKey(key, steps) {
  const isMinor = /m$/i.test(key || '');
  const root = (key || 'C').replace(/m$/i, '');
  const normalized = NOTES[root] || root;
  const index = KEYS.indexOf(normalized);
  if (index < 0) return key || 'C';
  return KEYS[(index + steps + 120) % 12] + (isMinor ? 'm' : '');
}
const emptySong = { title:'', artist:'', category:'cover', original_key:'C', lyrics:'', notes:'', youtube_url:'', yandex_music_url:'', spotify_url:'', cover_url:'' };
function getYouTubeEmbedUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value.trim());
    if (!['https:','http:'].includes(url.protocol)) return '';
    let id = '';
    if (url.hostname === 'youtu.be' || url.hostname === 'www.youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else if (/^\/(embed|shorts)\//.test(url.pathname)) id = url.pathname.split('/')[2] || '';
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? 'https://www.youtube-nocookie.com/embed/' + id : '';
  } catch { return ''; }
}

export default function App() {
  const [session,setSession] = useState(null);
  const [authReady,setAuthReady] = useState(false);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authMode,setAuthMode] = useState('login');
  const [authMessage,setAuthMessage] = useState('');
  const [authBusy,setAuthBusy] = useState(false);
  const [songs,setSongs] = useState([]);
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState(null);
  const [activeSection,setActiveSection] = useState('home');
  const [playlists,setPlaylists] = useState([]);
  const [activePlaylist,setActivePlaylist] = useState(null);
  const [playlistEditing,setPlaylistEditing] = useState(false);
  const [playlistDraft,setPlaylistDraft] = useState({title:'',description:'',group_name:'',cover_url:''});
  const [playlistCoverFile,setPlaylistCoverFile] = useState(null);
  const [playlistCoverPreview,setPlaylistCoverPreview] = useState('');
  const [removePlaylistCover,setRemovePlaylistCover] = useState(false);
  const [playlistSongIds,setPlaylistSongIds] = useState([]);
  const [playlistSaving,setPlaylistSaving] = useState(false);
  const [pendingPlaylistId,setPendingPlaylistId] = useState(null);
  const [transpose,setTranspose] = useState(0);
  const [lyricsFontSize,setLyricsFontSize] = useState(15);
  const [autoScroll,setAutoScroll] = useState(false);
  const [autoScrollSpeed,setAutoScrollSpeed] = useState(30);
  const [editing,setEditing] = useState(false);
  const [draft,setDraft] = useState(emptySong);
  const keySuggestions = useMemo(() => analyzeKeyCandidates(draft.lyrics), [draft.lyrics]);
  const [coverFile,setCoverFile] = useState(null);
  const [coverPreview,setCoverPreview] = useState('');
  const [removeCover,setRemoveCover] = useState(false);
  const [saving,setSaving] = useState(false);
  const [busy,setBusy] = useState(false);
  const [audio,setAudio] = useState([]);
  const [comments,setComments] = useState([]);
  const [commentDraft,setCommentDraft] = useState('');
  const [commentsBusy,setCommentsBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [loading,setLoading] = useState(true);
  const [profile,setProfile] = useState(null);
  const [profileDraft,setProfileDraft] = useState({username:'',bio:'',website:''});
  const [profileOpen,setProfileOpen] = useState(false);
  const [viewedProfile,setViewedProfile] = useState(null);
  const [profileBusy,setProfileBusy] = useState(false);
  const [profileMap,setProfileMap] = useState({});

  useEffect(() => {
    if (!autoScroll) return;
    const timer = setInterval(() => {
      const root = document.documentElement;
      if (window.innerHeight + window.scrollY >= root.scrollHeight - 2) {
        setAutoScroll(false);
        return;
      }
      window.scrollBy(0, autoScrollSpeed / 20);
    }, 50);
    return () => clearInterval(timer);
  }, [autoScroll, autoScrollSpeed, selected?.id]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({data}) => { setSession(data.session); setAuthReady(true); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => { setSession(next); setAuthReady(true); });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session?.user?.id) { loadSongs(); loadPlaylists(); } else { setSongs([]); setPlaylists([]); setActivePlaylist(null); setActiveSection('home'); setSelected(null); setAudio([]); setComments([]); setEditing(false); setPlaylistEditing(false); setLoading(false); } }, [session?.user?.id]);
  useEffect(() => { if (session?.user?.id) loadProfile(); else { setProfile(null); setProfileOpen(false); } }, [session?.user?.id]);
  async function loadProfile() {
    if (!session?.user?.id) return;
    const {data,error} = await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
    if (error) { setNotice('Не удалось загрузить профиль: '+error.message); return; }
    if (data) { setProfile(data); setProfileMap(old=>({...old,[data.id]:data})); setProfileDraft({username:data.username||'',bio:data.bio||'',website:data.website||''}); }
    else {
      const base=(session.user.email||'user').split('@')[0].replace(/[^a-zA-Z0-9_]/g,'').slice(0,15)||'user';
      const initial={id:session.user.id,username:base+'_'+session.user.id.slice(0,4).toLowerCase(),bio:'',website:''};
      const created=await supabase.from('profiles').insert(initial).select().single();
      if (created.error) setNotice('Не удалось создать профиль: '+created.error.message);
      else { setProfile(created.data); setProfileDraft({username:created.data.username,bio:'',website:''}); }
    }
  }
  async function saveProfile(e) {
    e.preventDefault(); if (!session || profileBusy) return;
    const username=profileDraft.username.trim();
    if (username.length<2 || username.length>24) { setNotice('Никнейм должен содержать от 2 до 24 символов.'); return; }
    setProfileBusy(true);
    const {data,error}=await supabase.from('profiles').upsert({id:session.user.id,username,bio:profileDraft.bio.trim(),website:profileDraft.website.trim(),avatar_url:profile?.avatar_url||null,updated_at:new Date().toISOString()}).select().single();
    if (error) setNotice(error.code==='23505'?'Этот никнейм уже занят. Выбери другой.':'Не удалось сохранить профиль: '+error.message);
    else { setProfile(data); setProfileMap(old=>({...old,[data.id]:data})); setProfileDraft({username:data.username,bio:data.bio||'',website:data.website||''}); setProfileOpen(false); setNotice('Профиль сохранён.'); }
    setProfileBusy(false);
  }
  async function uploadAvatar(file) {
    if (!file || !session) return;
    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) { setNotice('Подойдут JPG, PNG, WEBP или GIF.'); return; }
    if (file.size>5*1024*1024) { setNotice('Размер фотографии не должен превышать 5 МБ.'); return; }
    setProfileBusy(true);
    const ext=file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
    const path=session.user.id+'/avatar.'+ext;
    const {error:uploadError}=await supabase.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'});
    if (uploadError) setNotice('Не удалось загрузить фото: '+uploadError.message);
    else {
      const {data:{publicUrl}}=supabase.storage.from('avatars').getPublicUrl(path);
      const {data,error}=await supabase.from('profiles').upsert({id:session.user.id,username:profile?.username||profileDraft.username,bio:profile?.bio||'',website:profile?.website||'',avatar_url:publicUrl+'?v='+Date.now(),updated_at:new Date().toISOString()}).select().single();
      if (error) setNotice('Фото загружено, но профиль не обновился: '+error.message);
      else { setProfile(data); setNotice('Фотография профиля обновлена.'); }
    }
    setProfileBusy(false);
  }
  async function openUserProfile(userId) {
    const cached=profileMap[userId];
    if (cached) { setViewedProfile(cached); return; }
    const {data,error}=await supabase.from('profiles').select('id,username,bio,website,avatar_url').eq('id',userId).maybeSingle();
    if (error) setNotice('Не удалось открыть профиль: '+error.message);
    else if (data) { setProfileMap(old=>({...old,[userId]:data})); setViewedProfile(data); }
    else setViewedProfile({id:userId,username:'Участник',bio:'',website:'',avatar_url:null});
  }
  async function loadPlaylists() {
    if (!session?.user?.id) { setPlaylists([]); return; }
    const {data,error}=await supabase.from('playlists').select('*,playlist_songs(song_id)').order('sort_order').order('created_at');
    if (error) setNotice('Не удалось загрузить подборки: '+error.message);
    else setPlaylists((data||[]).map(item=>({...item,song_ids:(item.playlist_songs||[]).map(link=>link.song_id)})));
  }
  function startNewPlaylist() {
    if (session?.user?.id!==OWNER_USER_ID) return;
    setActivePlaylist(null); setPlaylistDraft({title:'',description:'',group_name:'',cover_url:''}); setPlaylistCoverFile(null); setPlaylistCoverPreview(''); setRemovePlaylistCover(false); setPlaylistSongIds([]); setPlaylistEditing(true); setSelected(null); setEditing(false);
  }
  function startEditPlaylist(playlist) {
    if (session?.user?.id!==OWNER_USER_ID) return;
    setActivePlaylist(playlist); setPlaylistDraft({title:playlist.title||'',description:playlist.description||'',group_name:playlist.group_name||'',cover_url:playlist.cover_url||''}); setPlaylistCoverFile(null); setPlaylistCoverPreview(playlist.cover_url||''); setRemovePlaylistCover(false); setPlaylistSongIds(playlist.song_ids||[]); setPlaylistEditing(true); setSelected(null); setEditing(false);
  }
  async function savePlaylist(e) {
    e.preventDefault(); if (session?.user?.id!==OWNER_USER_ID || playlistSaving) return;
    setPlaylistSaving(true);
    const payload={title:playlistDraft.title.trim(),description:playlistDraft.description.trim(),group_name:playlistDraft.group_name.trim(),cover_url:removePlaylistCover?null:(playlistDraft.cover_url||null),created_by:session.user.id,updated_at:new Date().toISOString()};
    const result=activePlaylist?.id ? await supabase.from('playlists').update(payload).eq('id',activePlaylist.id).select().single() : await supabase.from('playlists').insert(payload).select().single();
    if (result.error) { setNotice('Не удалось сохранить подборку: '+result.error.message); setPlaylistSaving(false); return; }
    const playlistId=result.data.id;
    let savedPlaylist=result.data;
    if (playlistCoverFile) {
      const extension=playlistCoverFile.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const path=session.user.id+'/'+playlistId+'/cover.'+extension;
      const {error:uploadError}=await supabase.storage.from('playlist-covers').upload(path,playlistCoverFile,{upsert:true,contentType:playlistCoverFile.type,cacheControl:'3600'});
      if (uploadError) { setNotice('Подборка сохранена, но обложку загрузить не удалось: '+uploadError.message); setPlaylistSaving(false); return; }
      const {data:{publicUrl}}=supabase.storage.from('playlist-covers').getPublicUrl(path);
      const {data:updated,error:updateError}=await supabase.from('playlists').update({cover_url:publicUrl+'?v='+Date.now(),updated_at:new Date().toISOString()}).eq('id',playlistId).select().single();
      if (updateError) { setNotice('Картинка загружена, но не удалось привязать её к подборке: '+updateError.message); setPlaylistSaving(false); return; }
      savedPlaylist=updated;
    }
    const removed=await supabase.from('playlist_songs').delete().eq('playlist_id',playlistId);
    if (removed.error) { setNotice('Подборка сохранена, но список песен не обновился: '+removed.error.message); setPlaylistSaving(false); await loadPlaylists(); return; }
    if (playlistSongIds.length) {
      const links=await supabase.from('playlist_songs').insert(playlistSongIds.map((song_id,index)=>({playlist_id:playlistId,song_id,sort_order:index})));
      if (links.error) { setNotice('Подборка сохранена, но песни не удалось привязать: '+links.error.message); setPlaylistSaving(false); await loadPlaylists(); return; }
    }
    await loadPlaylists(); setActivePlaylist({...savedPlaylist,song_ids:playlistSongIds}); setPlaylistEditing(false); setPlaylistCoverFile(null); setPlaylistCoverPreview(''); setRemovePlaylistCover(false); setNotice('Подборка сохранена.'); setPlaylistSaving(false);
  }
  async function deletePlaylist(playlist) {
    if (session?.user?.id!==OWNER_USER_ID) return;
    if (!confirm('Удалить подборку «'+playlist.title+'»? Песни останутся в библиотеке.')) return;
    const {error}=await supabase.from('playlists').delete().eq('id',playlist.id);
    if (error) setNotice('Не удалось удалить подборку: '+error.message);
    else { setPlaylists(items=>items.filter(item=>item.id!==playlist.id)); setActivePlaylist(null); setActiveSection('home'); setNotice('Подборка удалена.'); }
  }
  async function loadSongs() {
    if (!session?.user?.id) { setSongs([]); setLoading(false); return; }
    setLoading(true);
    const {data,error} = await supabase.from('songs').select('*').order('title');
    if (error) setNotice('Не удалось загрузить песни: ' + error.message);
    else setSongs(data || []);
    setLoading(false);
  }
  async function authenticate(e) {
    e.preventDefault();
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const result = authMode === 'login'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      const { error, data } = result;
      if (error) {
        setAuthMessage('Не удалось выполнить действие: ' + error.message);
      } else if (authMode === 'signup' && !data.session) {
        setAuthMessage('Аккаунт создан. Проверь почту и подтверди адрес, затем войди.');
      } else {
        setAuthMessage(authMode === 'signup' ? 'Аккаунт создан, ты вошёл на сайт.' : 'Вход выполнен.');
      }
    } catch (error) {
      setAuthMessage('Ошибка авторизации: ' + (error?.message || 'неизвестная ошибка'));
    } finally {
      setAuthBusy(false);
    }
  }
  async function openSong(song) {
    setActiveSection('playlist');
    setSelected(song); setTranspose(0); setLyricsFontSize(15); setEditing(false); setAudio([]); setComments([]); setCommentDraft('');
    const [{data:audioData,error:audioError},{data:commentData,error:commentError}] = await Promise.all([
      supabase.from('song_audio').select('*').eq('song_id',song.id).order('created_at'),
      supabase.from('song_comments').select('*').eq('song_id',song.id).order('created_at')
    ]);
    if (!audioError) setAudio(audioData || []);
    if (!commentError) {
      setComments(commentData || []);
      const ids=[...new Set((commentData||[]).map(item=>item.user_id).filter(Boolean))];
      if (ids.length) { const {data:people}=await supabase.from('profiles').select('id,username,avatar_url').in('id',ids); if (people) setProfileMap(old=>({...old,...Object.fromEntries(people.map(person=>[person.id,person]))})); }
    }
    else setNotice('Не удалось загрузить комментарии: ' + commentError.message);
  }
  function startNew() { if (session?.user?.id !== OWNER_USER_ID) return; setPendingPlaylistId(activeSection==='playlist'?activePlaylist?.id||null:null); setSelected(null); setDraft({...emptySong,category:activeSection==='band'?'band':'cover'}); setCoverFile(null); setCoverPreview(''); setRemoveCover(false); setEditing(true); setTranspose(0); }
  function startEdit(song) { if (session?.user?.id !== OWNER_USER_ID || session.user.id !== song.created_by) return; setDraft({title:song.title||'',artist:song.artist||'',category:song.category||'cover',original_key:song.original_key||'C',lyrics:song.lyrics||'',notes:song.notes||'',youtube_url:song.youtube_url||'',yandex_music_url:song.yandex_music_url||'',spotify_url:song.spotify_url||'',cover_url:song.cover_url||''}); setCoverFile(null); setCoverPreview(song.cover_url||''); setRemoveCover(false); setSelected(song); setEditing(true); }
  async function saveSong(e) {
    e.preventDefault(); if (session?.user?.id !== OWNER_USER_ID || (selected?.id && selected.created_by !== session.user.id)) return;
    setSaving(true); setNotice('');
    const normalizedArtist=draft.artist.trim().toLocaleLowerCase('ru-RU').replace(/[\\s_-]+/g,'');
    const automaticCategory=normalizedArtist==='этолиза'?'band':'cover';
    const payload = {...draft, category:automaticCategory, title:draft.title.trim(), artist:draft.artist.trim(), youtube_url:draft.youtube_url.trim(), yandex_music_url:draft.yandex_music_url.trim(), spotify_url:draft.spotify_url.trim(), cover_url:removeCover?null:(draft.cover_url||null), created_by:session.user.id};
    const result = selected?.id
      ? await supabase.from('songs').update(payload).eq('id',selected.id).select().single()
      : await supabase.from('songs').insert(payload).select().single();
    if (result.error) { setNotice('Ошибка сохранения: ' + result.error.message); setSaving(false); return; }
    let savedSong=result.data;
    if (coverFile) {
      const extension=coverFile.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const path=session.user.id+'/'+savedSong.id+'/cover.'+extension;
      const {error:uploadError}=await supabase.storage.from('song-covers').upload(path,coverFile,{upsert:true,contentType:coverFile.type,cacheControl:'3600'});
      if (uploadError) { setSelected(savedSong); setNotice('Песня сохранена, но обложку загрузить не удалось: '+uploadError.message); setSaving(false); return; }
      const {data:{publicUrl}}=supabase.storage.from('song-covers').getPublicUrl(path);
      const coverUrl=publicUrl+'?v='+Date.now();
      const {data:updated,error:updateError}=await supabase.from('songs').update({cover_url:coverUrl}).eq('id',savedSong.id).select().single();
      if (updateError) { setSelected(savedSong); setNotice('Обложка загружена, но не удалось привязать её к песне: '+updateError.message); setSaving(false); return; }
      savedSong=updated;
    }
    if (pendingPlaylistId && !selected?.id) { const linked=await supabase.from('playlist_songs').insert({playlist_id:pendingPlaylistId,song_id:savedSong.id,sort_order:playlistSongs.length}); if (linked.error) setNotice('Песня сохранена, но не добавлена в подборку: '+linked.error.message); else { const ids=[...(activePlaylist?.song_ids||[]),savedSong.id]; setActivePlaylist({...activePlaylist,song_ids:ids}); } await loadPlaylists(); } setPendingPlaylistId(null); setSelected(savedSong); setDraft({...draft,cover_url:savedSong.cover_url||''}); setCoverFile(null); setCoverPreview(savedSong.cover_url||''); setRemoveCover(false); setEditing(false); await loadSongs(); setNotice('Песня сохранена.');
    setSaving(false);
  }
  async function deleteSong(song) {
    if (session?.user?.id !== OWNER_USER_ID || session.user.id !== song.created_by) return;
    if (!confirm('Удалить песню «' + song.title + '»?')) return;
    const {error} = await supabase.from('songs').delete().eq('id',song.id);
    if (error) setNotice('Не удалось удалить: '+error.message);
    else { setSelected(null); await loadSongs(); setNotice('Песня удалена.'); }
  }
  async function addComment(e) {
    e.preventDefault();
    if (!session || !selected || !commentDraft.trim() || commentsBusy) return;
    setCommentsBusy(true);
    const {data,error} = await supabase.from('song_comments').insert({
      song_id: selected.id, user_id: session.user.id, body: commentDraft.trim()
    }).select().single();
    if (error) setNotice('Не удалось отправить комментарий: ' + error.message);
    else { setComments(items => [...items, data]); setCommentDraft(''); }
    setCommentsBusy(false);
  }
  async function deleteComment(comment) {
    if (!session || session.user.id !== comment.user_id) return;
    const {error} = await supabase.from('song_comments').delete().eq('id',comment.id);
    if (error) setNotice('Не удалось удалить комментарий: ' + error.message);
    else setComments(items => items.filter(item => item.id !== comment.id));
  }
  async function uploadAudio(file) {
    if (!file || !selected || session?.user?.id !== OWNER_USER_ID) return;
    if (file.size > 100*1024*1024) { setNotice('Файл больше лимита 100 МБ.'); return; }
    setBusy(true);
    const safeName = file.name.replace(/[^\p{L}\p{N}._-]/gu,'_');
    const path = session.user.id + '/' + selected.id + '/' + Date.now() + '-' + safeName;
    const {error:uploadError} = await supabase.storage.from('song-audio').upload(path,file,{contentType:file.type,upsert:false});
    if (uploadError) setNotice('Ошибка загрузки: '+uploadError.message);
    else {
      const {error} = await supabase.from('song_audio').insert({song_id:selected.id,title:file.name,storage_path:path,mime_type:file.type,size_bytes:file.size,uploaded_by:session.user.id});
      if (error) setNotice('Файл загружен, но метаданные не сохранились: '+error.message);
      else { setNotice('Аудиозапись загружена.'); await openSong(selected); }
    }
    setBusy(false);
  }
  const filtered = useMemo(() => songs.filter(s => (s.title+' '+(s.artist||'')).toLowerCase().includes(query.toLowerCase())),[songs,query]);
  const playlistSongs = useMemo(() => activePlaylist ? (activePlaylist.song_ids||[]).map(id=>songs.find(song=>song.id===id)).filter(Boolean) : [],[activePlaylist,songs]);
  async function playUrl(path) {
    if (!session) { setNotice('Войди, чтобы слушать аудиозаписи.'); return; }
    const {data,error} = await supabase.storage.from('song-audio').createSignedUrl(path, 60*10);
    if (error) setNotice(error.message); else window.open(data.signedUrl,'_blank','noopener,noreferrer');
  }
  if (!supabase) return <main className="setup"><img className="brand-mark" src="/logo.png" alt="" /><h1>Это Лиза</h1><p>Чтобы запустить сайт, добавь переменные окружения Supabase в Vercel:</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_ANON_KEY</code></main>;

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#" onClick={()=>{setSelected(null);setEditing(false);setPlaylistEditing(false);setActivePlaylist(null);setActiveSection("home");setQuery("");}}><img className="brand-mark" src="/logo.png" alt="" /><span>ЭтоЛиза<small>общая база песен</small></span></a>
      <div className="top-actions">{session ? <><button className="profile-trigger" onClick={()=>{setProfileDraft({username:profile?.username||'',bio:profile?.bio||'',website:profile?.website||''});setProfileOpen(true)}}>{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:<UserRound size={17}/>}<span>{profile?.username||'Профиль'}</span></button><button className="icon-btn" title="Выйти" onClick={()=>supabase.auth.signOut()}><LogOut size={18}/></button></> : <button className="login-short" onClick={()=>document.getElementById('auth')?.scrollIntoView({behavior:'smooth'})}><LogIn size={16}/> Войти</button>}</div>
    </header>
    <main className="layout">
      <aside className="sidebar">
        {session && <><div className="side-heading"><span>БИБЛИОТЕКА</span><span className="count">{songs.length}</span></div>
        <label className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти песню или исполнителя"/></label></>}
        {session?.user?.id === OWNER_USER_ID && <button className="new-song" onClick={startNew}><Plus size={17}/> Добавить песню</button>}
        {session?.user?.id !== OWNER_USER_ID && session && <p className="muted small">Просмотр и обсуждение доступны после входа. Добавлять и редактировать песни может только владелец сайта.</p>}
        {session && <div className="song-list">{loading ? <p className="muted">Загружаем библиотеку…</p> : filtered.length ? filtered.map(song=><button key={song.id} className={'song-row '+(selected?.id===song.id?'active':'')} onClick={()=>openSong(song)}>{song.cover_url?<img className="song-cover-thumb" src={song.cover_url} alt=""/>:<span className="song-icon"><Music2 size={16}/></span>}<span className="song-meta"><b>{song.title}</b><small>{song.artist || 'Исполнитель не указан'}</small></span></button>) : <div className="empty-list">Пока пусто. Добавь первую песню.</div>}</div>}
        {!session && <section className="auth-card" id="auth"><div className="auth-title"><KeyRound size={17}/> Аккаунт</div><form onSubmit={authenticate}><input type="email" placeholder="Электронная почта" value={email} onChange={e=>setEmail(e.target.value)} required/><input type="password" placeholder="Пароль (от 6 символов)" value={password} onChange={e=>setPassword(e.target.value)} minLength="6" required/><button className="primary full" type="submit" disabled={authBusy}>{authBusy?'Подождите…':authMode==='login'?'Войти':'Создать аккаунт'}</button></form><button className="text-button" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthMessage('')}}>{authMode==='login'?'Нет аккаунта? Зарегистрироваться':'Уже есть аккаунт? Войти'}</button>{authMessage&&<p className="auth-message">{authMessage}</p>}</section>}
      </aside>
      <section className="content">
        {notice && <div className="notice">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        {!authReady ? <div className="welcome"><div className="eyebrow">ПОДКЛЮЧЕНИЕ</div><h1>Проверяем вход…</h1></div> : !session ? <div className="welcome"><div className="welcome-art"><KeyRound size={36}/></div><div className="eyebrow">ЗАКРЫТАЯ БИБЛИОТЕКА</div><h1>Войди,<br/><em>чтобы продолжить.</em></h1><p>Песни, аккорды, аудиозаписи и комментарии доступны только зарегистрированным пользователям. Войди или создай аккаунт в блоке «Аккаунт» слева.</p><button className="primary" onClick={()=>document.getElementById('auth')?.scrollIntoView({behavior:'smooth'})}><LogIn size={17}/> Перейти ко входу</button><div className="welcome-foot">ТЕКСТЫ · АККОРДЫ · ЗАПИСИ</div></div> : playlistEditing ? <section className="editor playlist-editor"><button className="back-to-catalog" type="button" onClick={()=>setPlaylistEditing(false)}>← Назад</button><div className="eyebrow">УПРАВЛЕНИЕ КАТАЛОГОМ</div><h1>{activePlaylist?.id?'Редактировать подборку':'Новая подборка'}</h1><form className="song-form" onSubmit={savePlaylist}><label>Название подборки<input value={playlistDraft.title} onChange={e=>setPlaylistDraft({...playlistDraft,title:e.target.value})} required maxLength="100" placeholder="Например, Лучшее"/></label><label>Название группы / исполнителя<input value={playlistDraft.group_name} onChange={e=>setPlaylistDraft({...playlistDraft,group_name:e.target.value})} maxLength="100" placeholder="Например, ЭтоЛиза"/></label><label>Описание<textarea value={playlistDraft.description} onChange={e=>setPlaylistDraft({...playlistDraft,description:e.target.value})} rows="3" maxLength="500" placeholder="Коротко о подборке…"/></label><div className="cover-editor"><div className="eyebrow">ОБЛОЖКА ПОДБОРКИ</div><div className="cover-editor-row">{playlistCoverPreview&&!removePlaylistCover?<img className="playlist-cover-preview" src={playlistCoverPreview} alt="Предпросмотр обложки"/>:<div className="playlist-cover-preview cover-placeholder"><Music2 size={28}/></div>}<div className="cover-editor-actions"><label className="upload-btn"><Upload size={15}/>{playlistCoverFile?'Выбрать другую':'Загрузить картинку'}<input type="file" accept="image/png,image/jpeg,image/gif" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/gif'].includes(file.type)){setNotice('Подойдут только PNG, JPG или GIF.');e.target.value='';return;}if(file.size>10*1024*1024){setNotice('Картинка не должна превышать 10 МБ.');e.target.value='';return;}setPlaylistCoverFile(file);setPlaylistCoverPreview(URL.createObjectURL(file));setRemovePlaylistCover(false);}}/></label>{playlistCoverPreview&&!removePlaylistCover&&<button type="button" className="text-button" onClick={()=>{setPlaylistCoverFile(null);setPlaylistCoverPreview('');setPlaylistDraft({...playlistDraft,cover_url:''});setRemovePlaylistCover(true);}}>Убрать обложку</button>}<span className="muted small">PNG, JPG или GIF · до 10 МБ</span></div></div></div><div className="playlist-song-picker"><div className="eyebrow">ПЕСНИ В ПОДБОРКЕ · {playlistSongIds.length}</div>{songs.map(song=><label className="playlist-song-option" key={song.id}><input type="checkbox" checked={playlistSongIds.includes(song.id)} onChange={e=>setPlaylistSongIds(ids=>e.target.checked?[...ids,song.id]:ids.filter(id=>id!==song.id))}/><span><b>{song.title}</b><small>{song.artist||'Исполнитель не указан'}</small></span></label>)}</div><div className="form-actions"><button type="button" className="secondary" onClick={()=>setPlaylistEditing(false)}>Отмена</button><button className="primary" disabled={playlistSaving}><Save size={16}/>{playlistSaving?'Сохраняем…':'Сохранить подборку'}</button></div></form></section> : editing ? <section className="editor"><div className="eyebrow">{selected?.id?'РЕДАКТИРОВАНИЕ':'НОВАЯ ПЕСНЯ'}</div><h1>{selected?.id?'Изменить песню':'Добавить песню'}</h1><form onSubmit={saveSong} className="song-form"><label>Название<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} required placeholder="Например, Бесполезно"/></label><label>Исполнитель<input value={draft.artist} onChange={e=>{const artist=e.target.value;const normalized=artist.trim().toLocaleLowerCase("ru-RU").replace(/[\\s_-]+/g,"");setDraft({...draft,artist,category:normalized==="этолиза"?"band":"cover"});}} placeholder="Кто исполняет"/></label><label>Раздел<select value={draft.category||"cover"} onChange={e=>setDraft({...draft,category:e.target.value})}><option value="band">ЭтоЛиза — песни группы</option><option value="cover">Остальные — каверы</option></select></label><div className="cover-editor"><div className="eyebrow">ОБЛОЖКА ПЕСНИ</div><div className="cover-editor-row">{coverPreview?<img className="cover-preview" src={coverPreview} alt="Предпросмотр обложки"/>:<div className="cover-preview cover-placeholder"><Music2 size={26}/></div>}<div className="cover-editor-actions"><label className="upload-btn"><Upload size={15}/>{coverFile?'Выбрать другую':'Загрузить обложку'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024){setNotice('Обложка не должна превышать 5 МБ.');e.target.value='';return;}setCoverFile(file);setCoverPreview(URL.createObjectURL(file));setRemoveCover(false);}}/></label>{coverPreview&&<button type="button" className="text-button" onClick={()=>{setCoverFile(null);setCoverPreview('');setDraft({...draft,cover_url:''});setRemoveCover(true);}}>Убрать обложку</button>}<span className="muted small">JPG, PNG или WEBP · до 5 МБ</span></div></div></div><label>Исходная тональность<select value={draft.original_key} onChange={e=>setDraft({...draft,original_key:e.target.value})}><optgroup label="Мажорные тональности">{KEYS.map(k=><option key={k} value={k}>{formatKey(k)}</option>)}</optgroup><optgroup label="Минорные тональности">{KEYS.map(k=><option key={k+'m'} value={k+'m'}>{formatKey(k+'m')}</option>)}</optgroup></select></label><div className="key-suggestions"><div className="eyebrow">ПОДБОР ТОНАЛЬНОСТИ ПО АККОРДАМ</div>{keySuggestions.length ? <><p className="muted small">Нашли несколько подходящих вариантов. Выбери тот, который лучше звучит с песней:</p><div className="key-suggestion-list">{keySuggestions.map((item,index)=><button type="button" className={draft.original_key===item.key?'key-suggestion selected':'key-suggestion'} key={item.key} onClick={()=>setDraft({...draft,original_key:item.key})}><b>{formatKey(item.key)}</b><span>{index===0?'Наиболее вероятная':index===1?'Второй вариант':'Третий вариант'}</span></button>)}</div><span className="muted small">Найдено аккордов: {keySuggestions[0].total}. Это музыкальная оценка, а не гарантированное определение тональности.</span></> : <p className="muted small">Добавь аккорды в квадратных скобках, например [Am], [F], [C], [G], чтобы увидеть варианты.</p>}</div>'react';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Search, Plus, Music2, LogIn, LogOut, Upload, Pencil, Trash2, X, Save, Headphones, KeyRound, MessageCircle, Send, UserRound, Camera, Globe } from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const OWNER_USER_ID = 'adda4e56-9431-4f5a-8c17-e104f7e375c2';
const KEYS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const NOTES = {'Db':'C♯','D♭':'C♯','Eb':'D♯','E♭':'D♯','Gb':'F♯','G♭':'F♯','Ab':'G♯','A♭':'G♯','Bb':'A♯','B♭':'A♯','H':'B'};
function transposeChord(chord, steps) {
  return chord.replace(/([A-G](?:#|b|♯|♭)?)/g, (root) => {
    const normalized = NOTES[root] || root;
    const i = KEYS.indexOf(normalized);
    return i < 0 ? root : KEYS[(i + steps + 120) % 12];
  });
}
function transposeText(text, steps) {
  if (!steps) return text;
  return text.split('\n').map(line => line.replace(/\[([A-G](?:#|b|♯|♭)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b|♯|♭)?)?)\]/g, (_, chord) => '[' + transposeChord(chord, steps) + ']')).join('\n');
}
function formatKey(key) {
  const isMinor = /m$/i.test(key || '');
  const root = (key || 'C').replace(/m$/i, '');
  return root + (isMinor ? 'm (Минорный)' : 'maj (Мажорный)');
}
function analyzeKeyCandidates(text) {
  const tokens = [...(text || '').matchAll(/\[([A-G](?:#|b|♯|♭)?(?:maj|min|m|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b|♯|♭)?)?)\]/gi)].map(match => match[1]);
  const chords = tokens.map(token => {
    const main = token.split('/')[0];
    const match = main.match(/^([A-G](?:#|b|♯|♭)?)(.*)$/i);
    if (!match) return null;
    const root = NOTES[match[1]] || match[1].replace('#', '♯').replace('b', '♭');
    const pitch = KEYS.indexOf(root);
    if (pitch < 0) return null;
    const suffix = match[2].toLowerCase();
    const quality = /dim/.test(suffix) ? 'dim' : /aug/.test(suffix) ? 'aug' : /^m(?!aj)|^min/.test(suffix) ? 'minor' : /sus/.test(suffix) ? 'sus' : 'major';
    return { pitch, quality };
  }).filter(Boolean);
  if (!chords.length) return [];
  const scales = { major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10] };
  const triads = { major: ['major','minor','minor','major','major','minor','dim'], minor: ['minor','dim','major','minor','minor','major','major'] };
  return KEYS.flatMap((root, rootIndex) => ['major','minor'].map(mode => {
    const scale = scales[mode];
    let score = 0;
    chords.forEach(({ pitch, quality }) => {
      const degree = (pitch - rootIndex + 12) % 12;
      const degreeIndex = scale.indexOf(degree);
      if (degreeIndex < 0) { score -= 1.1; return; }
      score += 2.2;
      const expected = triads[mode][degreeIndex];
      if (quality === expected) score += 1.35;
      else if (quality === 'sus') score += 0.25;
      else score -= 0.9;
      if (degreeIndex === 0) score += 1.1;
      if (degreeIndex === 4) score += 0.45;
    });
    score += Math.min(chords.filter(chord => chord.pitch === rootIndex).length, 3) * 0.35;
    return { key: root + (mode === 'minor' ? 'm' : ''), score, total: chords.length };
  })).sort((a, b) => b.score - a.score).slice(0, 3);
}
function transposeKey(key, steps) {
  const isMinor = /m$/i.test(key || '');
  const root = (key || 'C').replace(/m$/i, '');
  const normalized = NOTES[root] || root;
  const index = KEYS.indexOf(normalized);
  if (index < 0) return key || 'C';
  return KEYS[(index + steps + 120) % 12] + (isMinor ? 'm' : '');
}
const emptySong = { title:'', artist:'', category:'cover', original_key:'C', lyrics:'', notes:'', youtube_url:'', yandex_music_url:'', spotify_url:'', cover_url:'' };
function getYouTubeEmbedUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value.trim());
    if (!['https:','http:'].includes(url.protocol)) return '';
    let id = '';
    if (url.hostname === 'youtu.be' || url.hostname === 'www.youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else if (/^\/(embed|shorts)\//.test(url.pathname)) id = url.pathname.split('/')[2] || '';
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? 'https://www.youtube-nocookie.com/embed/' + id : '';
  } catch { return ''; }
}

export default function App() {
  const [session,setSession] = useState(null);
  const [authReady,setAuthReady] = useState(false);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authMode,setAuthMode] = useState('login');
  const [authMessage,setAuthMessage] = useState('');
  const [authBusy,setAuthBusy] = useState(false);
  const [songs,setSongs] = useState([]);
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState(null);
  const [activeSection,setActiveSection] = useState('home');
  const [playlists,setPlaylists] = useState([]);
  const [activePlaylist,setActivePlaylist] = useState(null);
  const [playlistEditing,setPlaylistEditing] = useState(false);
  const [playlistDraft,setPlaylistDraft] = useState({title:'',description:'',group_name:'',cover_url:''});
  const [playlistCoverFile,setPlaylistCoverFile] = useState(null);
  const [playlistCoverPreview,setPlaylistCoverPreview] = useState('');
  const [removePlaylistCover,setRemovePlaylistCover] = useState(false);
  const [playlistSongIds,setPlaylistSongIds] = useState([]);
  const [playlistSaving,setPlaylistSaving] = useState(false);
  const [pendingPlaylistId,setPendingPlaylistId] = useState(null);
  const [transpose,setTranspose] = useState(0);
  const [lyricsFontSize,setLyricsFontSize] = useState(15);
  const [autoScroll,setAutoScroll] = useState(false);
  const [autoScrollSpeed,setAutoScrollSpeed] = useState(30);
  const [editing,setEditing] = useState(false);
  const [draft,setDraft] = useState(emptySong);
  const keySuggestions = useMemo(() => analyzeKeyCandidates(draft.lyrics), [draft.lyrics]);
  const [coverFile,setCoverFile] = useState(null);
  const [coverPreview,setCoverPreview] = useState('');
  const [removeCover,setRemoveCover] = useState(false);
  const [saving,setSaving] = useState(false);
  const [busy,setBusy] = useState(false);
  const [audio,setAudio] = useState([]);
  const [comments,setComments] = useState([]);
  const [commentDraft,setCommentDraft] = useState('');
  const [commentsBusy,setCommentsBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [loading,setLoading] = useState(true);
  const [profile,setProfile] = useState(null);
  const [profileDraft,setProfileDraft] = useState({username:'',bio:'',website:''});
  const [profileOpen,setProfileOpen] = useState(false);
  const [viewedProfile,setViewedProfile] = useState(null);
  const [profileBusy,setProfileBusy] = useState(false);
  const [profileMap,setProfileMap] = useState({});

  useEffect(() => {
    if (!autoScroll) return;
    const timer = setInterval(() => {
      const root = document.documentElement;
      if (window.innerHeight + window.scrollY >= root.scrollHeight - 2) {
        setAutoScroll(false);
        return;
      }
      window.scrollBy(0, autoScrollSpeed / 20);
    }, 50);
    return () => clearInterval(timer);
  }, [autoScroll, autoScrollSpeed, selected?.id]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({data}) => { setSession(data.session); setAuthReady(true); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => { setSession(next); setAuthReady(true); });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session?.user?.id) { loadSongs(); loadPlaylists(); } else { setSongs([]); setPlaylists([]); setActivePlaylist(null); setActiveSection('home'); setSelected(null); setAudio([]); setComments([]); setEditing(false); setPlaylistEditing(false); setLoading(false); } }, [session?.user?.id]);
  useEffect(() => { if (session?.user?.id) loadProfile(); else { setProfile(null); setProfileOpen(false); } }, [session?.user?.id]);
  async function loadProfile() {
    if (!session?.user?.id) return;
    const {data,error} = await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
    if (error) { setNotice('Не удалось загрузить профиль: '+error.message); return; }
    if (data) { setProfile(data); setProfileMap(old=>({...old,[data.id]:data})); setProfileDraft({username:data.username||'',bio:data.bio||'',website:data.website||''}); }
    else {
      const base=(session.user.email||'user').split('@')[0].replace(/[^a-zA-Z0-9_]/g,'').slice(0,15)||'user';
      const initial={id:session.user.id,username:base+'_'+session.user.id.slice(0,4).toLowerCase(),bio:'',website:''};
      const created=await supabase.from('profiles').insert(initial).select().single();
      if (created.error) setNotice('Не удалось создать профиль: '+created.error.message);
      else { setProfile(created.data); setProfileDraft({username:created.data.username,bio:'',website:''}); }
    }
  }
  async function saveProfile(e) {
    e.preventDefault(); if (!session || profileBusy) return;
    const username=profileDraft.username.trim();
    if (username.length<2 || username.length>24) { setNotice('Никнейм должен содержать от 2 до 24 символов.'); return; }
    setProfileBusy(true);
    const {data,error}=await supabase.from('profiles').upsert({id:session.user.id,username,bio:profileDraft.bio.trim(),website:profileDraft.website.trim(),avatar_url:profile?.avatar_url||null,updated_at:new Date().toISOString()}).select().single();
    if (error) setNotice(error.code==='23505'?'Этот никнейм уже занят. Выбери другой.':'Не удалось сохранить профиль: '+error.message);
    else { setProfile(data); setProfileMap(old=>({...old,[data.id]:data})); setProfileDraft({username:data.username,bio:data.bio||'',website:data.website||''}); setProfileOpen(false); setNotice('Профиль сохранён.'); }
    setProfileBusy(false);
  }
  async function uploadAvatar(file) {
    if (!file || !session) return;
    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) { setNotice('Подойдут JPG, PNG, WEBP или GIF.'); return; }
    if (file.size>5*1024*1024) { setNotice('Размер фотографии не должен превышать 5 МБ.'); return; }
    setProfileBusy(true);
    const ext=file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
    const path=session.user.id+'/avatar.'+ext;
    const {error:uploadError}=await supabase.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'});
    if (uploadError) setNotice('Не удалось загрузить фото: '+uploadError.message);
    else {
      const {data:{publicUrl}}=supabase.storage.from('avatars').getPublicUrl(path);
      const {data,error}=await supabase.from('profiles').upsert({id:session.user.id,username:profile?.username||profileDraft.username,bio:profile?.bio||'',website:profile?.website||'',avatar_url:publicUrl+'?v='+Date.now(),updated_at:new Date().toISOString()}).select().single();
      if (error) setNotice('Фото загружено, но профиль не обновился: '+error.message);
      else { setProfile(data); setNotice('Фотография профиля обновлена.'); }
    }
    setProfileBusy(false);
  }
  async function openUserProfile(userId) {
    const cached=profileMap[userId];
    if (cached) { setViewedProfile(cached); return; }
    const {data,error}=await supabase.from('profiles').select('id,username,bio,website,avatar_url').eq('id',userId).maybeSingle();
    if (error) setNotice('Не удалось открыть профиль: '+error.message);
    else if (data) { setProfileMap(old=>({...old,[userId]:data})); setViewedProfile(data); }
    else setViewedProfile({id:userId,username:'Участник',bio:'',website:'',avatar_url:null});
  }
  async function loadPlaylists() {
    if (!session?.user?.id) { setPlaylists([]); return; }
    const {data,error}=await supabase.from('playlists').select('*,playlist_songs(song_id)').order('sort_order').order('created_at');
    if (error) setNotice('Не удалось загрузить подборки: '+error.message);
    else setPlaylists((data||[]).map(item=>({...item,song_ids:(item.playlist_songs||[]).map(link=>link.song_id)})));
  }
  function startNewPlaylist() {
    if (session?.user?.id!==OWNER_USER_ID) return;
    setActivePlaylist(null); setPlaylistDraft({title:'',description:'',group_name:'',cover_url:''}); setPlaylistCoverFile(null); setPlaylistCoverPreview(''); setRemovePlaylistCover(false); setPlaylistSongIds([]); setPlaylistEditing(true); setSelected(null); setEditing(false);
  }
  function startEditPlaylist(playlist) {
    if (session?.user?.id!==OWNER_USER_ID) return;
    setActivePlaylist(playlist); setPlaylistDraft({title:playlist.title||'',description:playlist.description||'',group_name:playlist.group_name||'',cover_url:playlist.cover_url||''}); setPlaylistCoverFile(null); setPlaylistCoverPreview(playlist.cover_url||''); setRemovePlaylistCover(false); setPlaylistSongIds(playlist.song_ids||[]); setPlaylistEditing(true); setSelected(null); setEditing(false);
  }
  async function savePlaylist(e) {
    e.preventDefault(); if (session?.user?.id!==OWNER_USER_ID || playlistSaving) return;
    setPlaylistSaving(true);
    const payload={title:playlistDraft.title.trim(),description:playlistDraft.description.trim(),group_name:playlistDraft.group_name.trim(),cover_url:removePlaylistCover?null:(playlistDraft.cover_url||null),created_by:session.user.id,updated_at:new Date().toISOString()};
    const result=activePlaylist?.id ? await supabase.from('playlists').update(payload).eq('id',activePlaylist.id).select().single() : await supabase.from('playlists').insert(payload).select().single();
    if (result.error) { setNotice('Не удалось сохранить подборку: '+result.error.message); setPlaylistSaving(false); return; }
    const playlistId=result.data.id;
    let savedPlaylist=result.data;
    if (playlistCoverFile) {
      const extension=playlistCoverFile.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const path=session.user.id+'/'+playlistId+'/cover.'+extension;
      const {error:uploadError}=await supabase.storage.from('playlist-covers').upload(path,playlistCoverFile,{upsert:true,contentType:playlistCoverFile.type,cacheControl:'3600'});
      if (uploadError) { setNotice('Подборка сохранена, но обложку загрузить не удалось: '+uploadError.message); setPlaylistSaving(false); return; }
      const {data:{publicUrl}}=supabase.storage.from('playlist-covers').getPublicUrl(path);
      const {data:updated,error:updateError}=await supabase.from('playlists').update({cover_url:publicUrl+'?v='+Date.now(),updated_at:new Date().toISOString()}).eq('id',playlistId).select().single();
      if (updateError) { setNotice('Картинка загружена, но не удалось привязать её к подборке: '+updateError.message); setPlaylistSaving(false); return; }
      savedPlaylist=updated;
    }
    const removed=await supabase.from('playlist_songs').delete().eq('playlist_id',playlistId);
    if (removed.error) { setNotice('Подборка сохранена, но список песен не обновился: '+removed.error.message); setPlaylistSaving(false); await loadPlaylists(); return; }
    if (playlistSongIds.length) {
      const links=await supabase.from('playlist_songs').insert(playlistSongIds.map((song_id,index)=>({playlist_id:playlistId,song_id,sort_order:index})));
      if (links.error) { setNotice('Подборка сохранена, но песни не удалось привязать: '+links.error.message); setPlaylistSaving(false); await loadPlaylists(); return; }
    }
    await loadPlaylists(); setActivePlaylist({...savedPlaylist,song_ids:playlistSongIds}); setPlaylistEditing(false); setPlaylistCoverFile(null); setPlaylistCoverPreview(''); setRemovePlaylistCover(false); setNotice('Подборка сохранена.'); setPlaylistSaving(false);
  }
  async function deletePlaylist(playlist) {
    if (session?.user?.id!==OWNER_USER_ID) return;
    if (!confirm('Удалить подборку «'+playlist.title+'»? Песни останутся в библиотеке.')) return;
    const {error}=await supabase.from('playlists').delete().eq('id',playlist.id);
    if (error) setNotice('Не удалось удалить подборку: '+error.message);
    else { setPlaylists(items=>items.filter(item=>item.id!==playlist.id)); setActivePlaylist(null); setActiveSection('home'); setNotice('Подборка удалена.'); }
  }
  async function loadSongs() {
    if (!session?.user?.id) { setSongs([]); setLoading(false); return; }
    setLoading(true);
    const {data,error} = await supabase.from('songs').select('*').order('title');
    if (error) setNotice('Не удалось загрузить песни: ' + error.message);
    else setSongs(data || []);
    setLoading(false);
  }
  async function authenticate(e) {
    e.preventDefault();
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const result = authMode === 'login'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      const { error, data } = result;
      if (error) {
        setAuthMessage('Не удалось выполнить действие: ' + error.message);
      } else if (authMode === 'signup' && !data.session) {
        setAuthMessage('Аккаунт создан. Проверь почту и подтверди адрес, затем войди.');
      } else {
        setAuthMessage(authMode === 'signup' ? 'Аккаунт создан, ты вошёл на сайт.' : 'Вход выполнен.');
      }
    } catch (error) {
      setAuthMessage('Ошибка авторизации: ' + (error?.message || 'неизвестная ошибка'));
    } finally {
      setAuthBusy(false);
    }
  }
  async function openSong(song) {
    setActiveSection('playlist');
    setSelected(song); setTranspose(0); setLyricsFontSize(15); setEditing(false); setAudio([]); setComments([]); setCommentDraft('');
    const [{data:audioData,error:audioError},{data:commentData,error:commentError}] = await Promise.all([
      supabase.from('song_audio').select('*').eq('song_id',song.id).order('created_at'),
      supabase.from('song_comments').select('*').eq('song_id',song.id).order('created_at')
    ]);
    if (!audioError) setAudio(audioData || []);
    if (!commentError) {
      setComments(commentData || []);
      const ids=[...new Set((commentData||[]).map(item=>item.user_id).filter(Boolean))];
      if (ids.length) { const {data:people}=await supabase.from('profiles').select('id,username,avatar_url').in('id',ids); if (people) setProfileMap(old=>({...old,...Object.fromEntries(people.map(person=>[person.id,person]))})); }
    }
    else setNotice('Не удалось загрузить комментарии: ' + commentError.message);
  }
  function startNew() { if (session?.user?.id !== OWNER_USER_ID) return; setPendingPlaylistId(activeSection==='playlist'?activePlaylist?.id||null:null); setSelected(null); setDraft({...emptySong,category:activeSection==='band'?'band':'cover'}); setCoverFile(null); setCoverPreview(''); setRemoveCover(false); setEditing(true); setTranspose(0); }
  function startEdit(song) { if (session?.user?.id !== OWNER_USER_ID || session.user.id !== song.created_by) return; setDraft({title:song.title||'',artist:song.artist||'',category:song.category||'cover',original_key:song.original_key||'C',lyrics:song.lyrics||'',notes:song.notes||'',youtube_url:song.youtube_url||'',yandex_music_url:song.yandex_music_url||'',spotify_url:song.spotify_url||'',cover_url:song.cover_url||''}); setCoverFile(null); setCoverPreview(song.cover_url||''); setRemoveCover(false); setSelected(song); setEditing(true); }
  async function saveSong(e) {
    e.preventDefault(); if (session?.user?.id !== OWNER_USER_ID || (selected?.id && selected.created_by !== session.user.id)) return;
    setSaving(true); setNotice('');
    const normalizedArtist=draft.artist.trim().toLocaleLowerCase('ru-RU').replace(/[\\s_-]+/g,'');
    const automaticCategory=normalizedArtist==='этолиза'?'band':'cover';
    const payload = {...draft, category:automaticCategory, title:draft.title.trim(), artist:draft.artist.trim(), youtube_url:draft.youtube_url.trim(), yandex_music_url:draft.yandex_music_url.trim(), spotify_url:draft.spotify_url.trim(), cover_url:removeCover?null:(draft.cover_url||null), created_by:session.user.id};
    const result = selected?.id
      ? await supabase.from('songs').update(payload).eq('id',selected.id).select().single()
      : await supabase.from('songs').insert(payload).select().single();
    if (result.error) { setNotice('Ошибка сохранения: ' + result.error.message); setSaving(false); return; }
    let savedSong=result.data;
    if (coverFile) {
      const extension=coverFile.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const path=session.user.id+'/'+savedSong.id+'/cover.'+extension;
      const {error:uploadError}=await supabase.storage.from('song-covers').upload(path,coverFile,{upsert:true,contentType:coverFile.type,cacheControl:'3600'});
      if (uploadError) { setSelected(savedSong); setNotice('Песня сохранена, но обложку загрузить не удалось: '+uploadError.message); setSaving(false); return; }
      const {data:{publicUrl}}=supabase.storage.from('song-covers').getPublicUrl(path);
      const coverUrl=publicUrl+'?v='+Date.now();
      const {data:updated,error:updateError}=await supabase.from('songs').update({cover_url:coverUrl}).eq('id',savedSong.id).select().single();
      if (updateError) { setSelected(savedSong); setNotice('Обложка загружена, но не удалось привязать её к песне: '+updateError.message); setSaving(false); return; }
      savedSong=updated;
    }
    if (pendingPlaylistId && !selected?.id) { const linked=await supabase.from('playlist_songs').insert({playlist_id:pendingPlaylistId,song_id:savedSong.id,sort_order:playlistSongs.length}); if (linked.error) setNotice('Песня сохранена, но не добавлена в подборку: '+linked.error.message); else { const ids=[...(activePlaylist?.song_ids||[]),savedSong.id]; setActivePlaylist({...activePlaylist,song_ids:ids}); } await loadPlaylists(); } setPendingPlaylistId(null); setSelected(savedSong); setDraft({...draft,cover_url:savedSong.cover_url||''}); setCoverFile(null); setCoverPreview(savedSong.cover_url||''); setRemoveCover(false); setEditing(false); await loadSongs(); setNotice('Песня сохранена.');
    setSaving(false);
  }
  async function deleteSong(song) {
    if (session?.user?.id !== OWNER_USER_ID || session.user.id !== song.created_by) return;
    if (!confirm('Удалить песню «' + song.title + '»?')) return;
    const {error} = await supabase.from('songs').delete().eq('id',song.id);
    if (error) setNotice('Не удалось удалить: '+error.message);
    else { setSelected(null); await loadSongs(); setNotice('Песня удалена.'); }
  }
  async function addComment(e) {
    e.preventDefault();
    if (!session || !selected || !commentDraft.trim() || commentsBusy) return;
    setCommentsBusy(true);
    const {data,error} = await supabase.from('song_comments').insert({
      song_id: selected.id, user_id: session.user.id, body: commentDraft.trim()
    }).select().single();
    if (error) setNotice('Не удалось отправить комментарий: ' + error.message);
    else { setComments(items => [...items, data]); setCommentDraft(''); }
    setCommentsBusy(false);
  }
  async function deleteComment(comment) {
    if (!session || session.user.id !== comment.user_id) return;
    const {error} = await supabase.from('song_comments').delete().eq('id',comment.id);
    if (error) setNotice('Не удалось удалить комментарий: ' + error.message);
    else setComments(items => items.filter(item => item.id !== comment.id));
  }
  async function uploadAudio(file) {
    if (!file || !selected || session?.user?.id !== OWNER_USER_ID) return;
    if (file.size > 100*1024*1024) { setNotice('Файл больше лимита 100 МБ.'); return; }
    setBusy(true);
    const safeName = file.name.replace(/[^\p{L}\p{N}._-]/gu,'_');
    const path = session.user.id + '/' + selected.id + '/' + Date.now() + '-' + safeName;
    const {error:uploadError} = await supabase.storage.from('song-audio').upload(path,file,{contentType:file.type,upsert:false});
    if (uploadError) setNotice('Ошибка загрузки: '+uploadError.message);
    else {
      const {error} = await supabase.from('song_audio').insert({song_id:selected.id,title:file.name,storage_path:path,mime_type:file.type,size_bytes:file.size,uploaded_by:session.user.id});
      if (error) setNotice('Файл загружен, но метаданные не сохранились: '+error.message);
      else { setNotice('Аудиозапись загружена.'); await openSong(selected); }
    }
    setBusy(false);
  }
  const filtered = useMemo(() => songs.filter(s => (s.title+' '+(s.artist||'')).toLowerCase().includes(query.toLowerCase())),[songs,query]);
  const playlistSongs = useMemo(() => activePlaylist ? (activePlaylist.song_ids||[]).map(id=>songs.find(song=>song.id===id)).filter(Boolean) : [],[activePlaylist,songs]);
  async function playUrl(path) {
    if (!session) { setNotice('Войди, чтобы слушать аудиозаписи.'); return; }
    const {data,error} = await supabase.storage.from('song-audio').createSignedUrl(path, 60*10);
    if (error) setNotice(error.message); else window.open(data.signedUrl,'_blank','noopener,noreferrer');
  }
  if (!supabase) return <main className="setup"><img className="brand-mark" src="/logo.png" alt="" /><h1>Это Лиза</h1><p>Чтобы запустить сайт, добавь переменные окружения Supabase в Vercel:</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_ANON_KEY</code></main>;

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#" onClick={()=>{setSelected(null);setEditing(false);setPlaylistEditing(false);setActivePlaylist(null);setActiveSection("home");setQuery("");}}><img className="brand-mark" src="/logo.png" alt="" /><span>ЭтоЛиза<small>общая база песен</small></span></a>
      <div className="top-actions">{session ? <><button className="profile-trigger" onClick={()=>{setProfileDraft({username:profile?.username||'',bio:profile?.bio||'',website:profile?.website||''});setProfileOpen(true)}}>{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:<UserRound size={17}/>}<span>{profile?.username||'Профиль'}</span></button><button className="icon-btn" title="Выйти" onClick={()=>supabase.auth.signOut()}><LogOut size={18}/></button></> : <button className="login-short" onClick={()=>document.getElementById('auth')?.scrollIntoView({behavior:'smooth'})}><LogIn size={16}/> Войти</button>}</div>
    </header>
    <main className="layout">
      <aside className="sidebar">
        {session && <><div className="side-heading"><span>БИБЛИОТЕКА</span><span className="count">{songs.length}</span></div>
        <label className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти песню или исполнителя"/></label></>}
        {session?.user?.id === OWNER_USER_ID && <button className="new-song" onClick={startNew}><Plus size={17}/> Добавить песню</button>}
        {session?.user?.id !== OWNER_USER_ID && session && <p className="muted small">Просмотр и обсуждение доступны после входа. Добавлять и редактировать песни может только владелец сайта.</p>}
        {session && <div className="song-list">{loading ? <p className="muted">Загружаем библиотеку…</p> : filtered.length ? filtered.map(song=><button key={song.id} className={'song-row '+(selected?.id===song.id?'active':'')} onClick={()=>openSong(song)}>{song.cover_url?<img className="song-cover-thumb" src={song.cover_url} alt=""/>:<span className="song-icon"><Music2 size={16}/></span>}<span className="song-meta"><b>{song.title}</b><small>{song.artist || 'Исполнитель не указан'}</small></span></button>) : <div className="empty-list">Пока пусто. Добавь первую песню.</div>}</div>}
        {!session && <section className="auth-card" id="auth"><div className="auth-title"><KeyRound size={17}/> Аккаунт</div><form onSubmit={authenticate}><input type="email" placeholder="Электронная почта" value={email} onChange={e=>setEmail(e.target.value)} required/><input type="password" placeholder="Пароль (от 6 символов)" value={password} onChange={e=>setPassword(e.target.value)} minLength="6" required/><button className="primary full" type="submit" disabled={authBusy}>{authBusy?'Подождите…':authMode==='login'?'Войти':'Создать аккаунт'}</button></form><button className="text-button" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthMessage('')}}>{authMode==='login'?'Нет аккаунта? Зарегистрироваться':'Уже есть аккаунт? Войти'}</button>{authMessage&&<p className="auth-message">{authMessage}</p>}</section>}
      </aside>
      <section className="content">
        {notice && <div className="notice">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        {!authReady ? <div className="welcome"><div className="eyebrow">ПОДКЛЮЧЕНИЕ</div><h1>Проверяем вход…</h1></div> : !session ? <div className="welcome"><div className="welcome-art"><KeyRound size={36}/></div><div className="eyebrow">ЗАКРЫТАЯ БИБЛИОТЕКА</div><h1>Войди,<br/><em>чтобы продолжить.</em></h1><p>Песни, аккорды, аудиозаписи и комментарии доступны только зарегистрированным пользователям. Войди или создай аккаунт в блоке «Аккаунт» слева.</p><button className="primary" onClick={()=>document.getElementById('auth')?.scrollIntoView({behavior:'smooth'})}><LogIn size={17}/> Перейти ко входу</button><div className="welcome-foot">ТЕКСТЫ · АККОРДЫ · ЗАПИСИ</div></div> : playlistEditing ? <section className="editor playlist-editor"><button className="back-to-catalog" type="button" onClick={()=>setPlaylistEditing(false)}>← Назад</button><div className="eyebrow">УПРАВЛЕНИЕ КАТАЛОГОМ</div><h1>{activePlaylist?.id?'Редактировать подборку':'Новая подборка'}</h1><form className="song-form" onSubmit={savePlaylist}><label>Название подборки<input value={playlistDraft.title} onChange={e=>setPlaylistDraft({...playlistDraft,title:e.target.value})} required maxLength="100" placeholder="Например, Лучшее"/></label><label>Название группы / исполнителя<input value={playlistDraft.group_name} onChange={e=>setPlaylistDraft({...playlistDraft,group_name:e.target.value})} maxLength="100" placeholder="Например, ЭтоЛиза"/></label><label>Описание<textarea value={playlistDraft.description} onChange={e=>setPlaylistDraft({...playlistDraft,description:e.target.value})} rows="3" maxLength="500" placeholder="Коротко о подборке…"/></label><div className="cover-editor"><div className="eyebrow">ОБЛОЖКА ПОДБОРКИ</div><div className="cover-editor-row">{playlistCoverPreview&&!removePlaylistCover?<img className="playlist-cover-preview" src={playlistCoverPreview} alt="Предпросмотр обложки"/>:<div className="playlist-cover-preview cover-placeholder"><Music2 size={28}/></div>}<div className="cover-editor-actions"><label className="upload-btn"><Upload size={15}/>{playlistCoverFile?'Выбрать другую':'Загрузить картинку'}<input type="file" accept="image/png,image/jpeg,image/gif" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/gif'].includes(file.type)){setNotice('Подойдут только PNG, JPG или GIF.');e.target.value='';return;}if(file.size>10*1024*1024){setNotice('Картинка не должна превышать 10 МБ.');e.target.value='';return;}setPlaylistCoverFile(file);setPlaylistCoverPreview(URL.createObjectURL(file));setRemovePlaylistCover(false);}}/></label>{playlistCoverPreview&&!removePlaylistCover&&<button type="button" className="text-button" onClick={()=>{setPlaylistCoverFile(null);setPlaylistCoverPreview('');setPlaylistDraft({...playlistDraft,cover_url:''});setRemovePlaylistCover(true);}}>Убрать обложку</button>}<span className="muted small">PNG, JPG или GIF · до 10 МБ</span></div></div></div><div className="playlist-song-picker"><div className="eyebrow">ПЕСНИ В ПОДБОРКЕ · {playlistSongIds.length}</div>{songs.map(song=><label className="playlist-song-option" key={song.id}><input type="checkbox" checked={playlistSongIds.includes(song.id)} onChange={e=>setPlaylistSongIds(ids=>e.target.checked?[...ids,song.id]:ids.filter(id=>id!==song.id))}/><span><b>{song.title}</b><small>{song.artist||'Исполнитель не указан'}</small></span></label>)}</div><div className="form-actions"><button type="button" className="secondary" onClick={()=>setPlaylistEditing(false)}>Отмена</button><button className="primary" disabled={playlistSaving}><Save size={16}/>{playlistSaving?'Сохраняем…':'Сохранить подборку'}</button></div></form></section> : editing ? <section className="editor"><div className="eyebrow">{selected?.id?'РЕДАКТИРОВАНИЕ':'НОВАЯ ПЕСНЯ'}</div><h1>{selected?.id?'Изменить песню':'Добавить песню'}</h1><form onSubmit={saveSong} className="song-form"><label>Название<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} required placeholder="Например, Бесполезно"/></label><label>Исполнитель<input value={draft.artist} onChange={e=>{const artist=e.target.value;const normalized=artist.trim().toLocaleLowerCase("ru-RU").replace(/[\\s_-]+/g,"");setDraft({...draft,artist,category:normalized==="этолиза"?"band":"cover"});}} placeholder="Кто исполняет"/></label><label>Раздел<select value={draft.category||"cover"} onChange={e=>setDraft({...draft,category:e.target.value})}><option value="band">ЭтоЛиза — песни группы</option><option value="cover">Остальные — каверы</option></select></label><div className="cover-editor"><div className="eyebrow">ОБЛОЖКА ПЕСНИ</div><div className="cover-editor-row">{coverPreview?<img className="cover-preview" src={coverPreview} alt="Предпросмотр обложки"/>:<div className="cover-preview cover-placeholder"><Music2 size={26}/></div>}<div className="cover-editor-actions"><label className="upload-btn"><Upload size={15}/>{coverFile?'Выбрать другую':'Загрузить обложку'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024){setNotice('Обложка не должна превышать 5 МБ.');e.target.value='';return;}setCoverFile(file);setCoverPreview(URL.createObjectURL(file));setRemoveCover(false);}}/></label>{coverPreview&&<button type="button" className="text-button" onClick={()=>{setCoverFile(null);setCoverPreview('');setDraft({...draft,cover_url:''});setRemoveCover(true);}}>Убрать обложку</button>}<span className="muted small">JPG, PNG или WEBP · до 5 МБ</span></div></div></div><label>Исходная тональность<select value={draft.original_key} onChange={e=>setDraft({...draft,original_key:e.target.value})}><optgroup label="Мажорные тональности">{KEYS.map(k=><option key={k} value={k}>{formatKey(k)}</option>)}</optgroup><optgroup label="Минорные тональности">{KEYS.map(k=><option key={k+'m'} value={k+'m'}>{formatKey(k+'m')}</option>)}</optgroup></select></label><label>Текст и аккорды<textarea value={draft.lyrics} onChange={e=>setDraft({...draft,lyrics:e.target.value})} rows="14" placeholder={'[Am]Текст песни...\n[F]Аккорды указывай в квадратных скобках.'}/></label><label>Заметки<textarea value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})} rows="3" placeholder="Каподастр, бой, комментарии…"/></label><div className="links-editor"><div className="eyebrow">ССЫЛКИ НА ПЛАТФОРМЫ</div><label>YouTube — ссылка на видео<input type="url" value={draft.youtube_url} onChange={e=>setDraft({...draft,youtube_url:e.target.value})} placeholder="https://youtube.com/watch?v=…" /></label><label>Яндекс Музыка — ссылка на трек<input type="url" value={draft.yandex_music_url} onChange={e=>setDraft({...draft,yandex_music_url:e.target.value})} placeholder="https://music.yandex.ru/album/…/track/…" /></label><label>Spotify — ссылка на трек<input type="url" value={draft.spotify_url} onChange={e=>setDraft({...draft,spotify_url:e.target.value})} placeholder="https://open.spotify.com/track/…" /></label></div><div className="form-actions"><button type="button" className="secondary" onClick={()=>{setEditing(false);setPendingPlaylistId(null);}}>Отмена</button><button className="primary" disabled={saving}><Save size={16}/>{saving?'Сохраняем…':'Сохранить песню'}</button></div></form></section>
        : selected ? <article className="song-view"><button className="back-to-catalog" onClick={()=>{setSelected(null);setAudio([]);setComments([]);setAutoScroll(false);}}>← Назад к разделу</button><div className="eyebrow">ПЕСНЯ В БИБЛИОТЕКЕ</div><div className="song-title-line"><div><h1>{selected.title}</h1><p className="artist">{selected.artist || 'Исполнитель не указан'}</p></div>{session?.user?.id===OWNER_USER_ID&&session?.user?.id===selected.created_by&&<div className="song-tools"><button className="icon-btn" title="Редактировать" onClick={()=>startEdit(selected)}><Pencil size={17}/></button><button className="icon-btn danger" title="Удалить" onClick={()=>deleteSong(selected)}><Trash2 size={17}/></button></div>}</div>
          <div className="controls"><div className="key-pill">ТОНАЛЬНОСТЬ <b>{formatKey(transposeKey(selected.original_key||'C',transpose))}</b></div><div className="transpose"><span>Транспонировать</span><button onClick={()=>setTranspose(v=>v-1)}>−</button><b>{transpose>0?'+':''}{transpose}</b><button onClick={()=>setTranspose(v=>v+1)}>+</button><button className="reset" onClick={()=>setTranspose(0)}>Сбросить</button></div><div className="transpose"><span>Размер текста</span><button aria-label="Уменьшить шрифт" disabled={lyricsFontSize<=12} onClick={()=>setLyricsFontSize(v=>Math.max(12,v-1))}>−</button><b>{lyricsFontSize}px</b><button aria-label="Увеличить шрифт" disabled={lyricsFontSize>=24} onClick={()=>setLyricsFontSize(v=>Math.min(24,v+1))}>+</button><button className="reset" onClick={()=>setLyricsFontSize(15)}>Сбросить</button></div></div>
          <div className="autoscroll-row"><button className={`autoscroll-toggle${autoScroll?" scroll-active":""}`} onClick={()=>setAutoScroll(v=>!v)}>{autoScroll?"Остановить прокрутку":"Запустить автопрокрутку"}</button><div className="autoscroll-speed"><span>Скорость</span><button aria-label="Медленнее" disabled={autoScrollSpeed<=10} onClick={()=>setAutoScrollSpeed(v=>Math.max(10,v-5))}>−</button><b>{autoScrollSpeed}</b><button aria-label="Быстрее" disabled={autoScrollSpeed>=100} onClick={()=>setAutoScrollSpeed(v=>Math.min(100,v+5))}>+</button><span>пикс./с</span></div></div>
          <div className="lyrics" style={{fontSize:lyricsFontSize+'px','--lyrics-font-size':lyricsFontSize+'px'}}>{selected.lyrics ? transposeText(selected.lyrics,transpose).split('\n').map((line,i)=><div className="lyric-line" key={i}>{line ? line.split(/(\[[^\]]+\])/g).map((part,j)=>part.startsWith('[')?<span className="chord" key={j}>{part.slice(1,-1)}</span>:<span key={j}>{part}</span>) : <div className="spacer-line"/>}</div>) : <p className="muted">Текст пока не добавлен.</p>}</div>
          {selected.notes&&<div className="notes"><b>Заметки</b><p>{selected.notes}</p></div>}
          {(selected.youtube_url||selected.yandex_music_url||selected.spotify_url)&&<section className="music-links"><div className="eyebrow">СЛУШАТЬ И СМОТРЕТЬ</div><h2>Песня на платформах</h2>{getYouTubeEmbedUrl(selected.youtube_url)&&<div className="youtube-preview"><iframe src={getYouTubeEmbedUrl(selected.youtube_url)} title={'YouTube: '+selected.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div>}<div className="platform-links">{selected.youtube_url&&<a href={selected.youtube_url} target="_blank" rel="noreferrer">YouTube <span>Открыть видео ↗</span></a>}{selected.yandex_music_url&&<a href={selected.yandex_music_url} target="_blank" rel="noreferrer">Яндекс Музыка <span>Открыть трек ↗</span></a>}{selected.spotify_url&&<a href={selected.spotify_url} target="_blank" rel="noreferrer">Spotify <span>Открыть трек ↗</span></a>}</div></section>}
          <section className="comments-section">
            <div className="eyebrow">ОБСУЖДЕНИЕ</div>
            <h2><MessageCircle size={19}/> Комментарии <span className="comment-count">{comments.length}</span></h2>
            {session ? <form className="comment-form" onSubmit={addComment}>
              <textarea value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} rows="3" maxLength="2000" placeholder="Напиши комментарий к песне…" required/>
              <button className="primary" type="submit" disabled={commentsBusy || !commentDraft.trim()}><Send size={15}/>{commentsBusy?'Отправляем…':'Отправить'}</button>
            </form> : <p className="muted">Войди, чтобы читать и оставлять комментарии.</p>}
            <div className="comment-list">{comments.length ? comments.map(comment=><div className="comment-card" key={comment.id}>
              <div className="comment-meta">{comment.user_id ? <button className="comment-author" onClick={()=>openUserProfile(comment.user_id)}>{profileMap[comment.user_id]?.avatar_url?<img src={profileMap[comment.user_id].avatar_url} alt=""/>:null}{(profileMap[comment.user_id]?.username||(session?.user?.id===comment.user_id?'Ты':'Участник'))}</button> : <span className="comment-author">Гость</span>}<time>{new Date(comment.created_at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}</time>
                {session?.user?.id===comment.user_id&&<button className="comment-delete" title="Удалить комментарий" onClick={()=>deleteComment(comment)}><Trash2 size={14}/></button>}
              </div><p>{comment.body}</p>
            </div>) : <p className="muted">Пока нет комментариев. Будь первым!</p>}</div>
          </section>
          <div className="audio-section"><div className="audio-head"><div><div className="eyebrow">МАТЕРИАЛЫ</div><h2><Headphones size={19}/> Аудиозаписи</h2></div>{session?.user?.id===OWNER_USER_ID&&<label className="upload-btn"><Upload size={16}/> {busy?'Загружаем…':'Загрузить аудио'}<input type="file" accept="audio/*" disabled={busy} onChange={e=>uploadAudio(e.target.files?.[0])}/></label>}</div>{audio.length?audio.map(item=><div className="audio-row" key={item.id}><Music2 size={17}/><span>{item.title}</span><button className="text-button" onClick={()=>playUrl(item.storage_path)}>Открыть</button></div>):<p className="muted">Аудиозаписей пока нет.</p>}</div>
        </article> : activeSection==='home' ? <section className="catalog-home"><div className="eyebrow">МУЗЫКАЛЬНАЯ БИБЛИОТЕКА</div><h1>Подборки <em>ЭтоЛиза</em></h1><p className="catalog-intro">Плейлисты и коллекции песен в одном месте.</p>{session?.user?.id===OWNER_USER_ID&&<button className="primary catalog-add" onClick={startNewPlaylist}><Plus size={17}/> Создать подборку</button>}<div className="playlist-grid">{playlists.map(playlist=><button className="playlist-card" key={playlist.id} onClick={()=>{setActivePlaylist(playlist);setActiveSection('playlist');setSelected(null);setQuery('');}}>{playlist.cover_url?<img className="playlist-card-cover" src={playlist.cover_url} alt=""/>:<span className="playlist-card-cover playlist-cover-placeholder"><Music2 size={42}/></span>}<span className="playlist-card-copy"><span className="eyebrow">{playlist.group_name||'ПОДБОРКА'}</span><b>{playlist.title}</b><small>{(playlist.song_ids||[]).length} песен</small></span><span className="category-arrow">↗</span></button>)}</div>{!playlists.length&&<div className="catalog-empty"><Music2 size={28}/><p>Пока нет подборок.</p></div>}</section> : <section className="catalog-page"><button className="back-to-catalog" onClick={()=>{setActiveSection('home');setActivePlaylist(null);setQuery('');setSelected(null);}}>← Все подборки</button><div className="eyebrow">{activePlaylist?.group_name||'ПЛЕЙЛИСТ'}</div><div className="playlist-page-heading">{activePlaylist?.cover_url&&<img src={activePlaylist.cover_url} alt="Обложка подборки"/>}<div><h1>{activePlaylist?.title||'Подборка'}</h1><p className="catalog-intro">{activePlaylist?.description}</p></div></div>{session?.user?.id===OWNER_USER_ID&&<div className="playlist-admin-actions"><button className="secondary" onClick={()=>startEditPlaylist(activePlaylist)}><Pencil size={15}/> Редактировать</button><button className="icon-btn danger" onClick={()=>deletePlaylist(activePlaylist)} title="Удалить подборку"><Trash2 size={16}/></button><button className="primary" onClick={startNew}><Plus size={16}/> Добавить песню</button></div>}{playlistSongs.length ? <div className="catalog-song-grid">{playlistSongs.map(song=><button className="catalog-song-card" key={song.id} onClick={()=>openSong(song)}>{song.cover_url?<img src={song.cover_url} alt=""/>:<span className="catalog-song-placeholder"><Music2 size={34}/></span>}<span className="catalog-song-title">{song.title}</span><span className="catalog-song-artist">{song.artist||'Исполнитель не указан'}</span></button>)}</div> : <div className="catalog-empty"><Music2 size={28}/><p>В этой подборке пока нет песен.</p></div>}</section>}
      </section>
    </main>
    {(profileOpen || viewedProfile) && <div className="profile-overlay" onClick={()=>{setProfileOpen(false);setViewedProfile(null)}}><section className="profile-modal" onClick={e=>e.stopPropagation()}><button className="profile-close" onClick={()=>{setProfileOpen(false);setViewedProfile(null)}}><X size={18}/></button>{profileOpen ? <><div className="eyebrow">АККАУНТ</div><h1>Мой профиль</h1><div className="profile-avatar-wrap">{profile?.avatar_url?<img className="profile-avatar" src={profile.avatar_url} alt="Аватар"/>:<div className="profile-avatar placeholder"><UserRound size={34}/></div>}<label className="avatar-upload"><Camera size={15}/> Изменить фото<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={profileBusy} onChange={e=>uploadAvatar(e.target.files?.[0])}/></label></div><form className="profile-form" onSubmit={saveProfile}><label>Никнейм<input value={profileDraft.username} onChange={e=>setProfileDraft({...profileDraft,username:e.target.value})} minLength="2" maxLength="24" required placeholder="Твой никнейм"/></label><label>О себе<textarea value={profileDraft.bio} onChange={e=>setProfileDraft({...profileDraft,bio:e.target.value})} maxLength="500" rows="4" placeholder="Расскажи немного о себе…"/></label><label>Ссылка / сайт<input value={profileDraft.website} onChange={e=>setProfileDraft({...profileDraft,website:e.target.value})} maxLength="200" placeholder="https://…"/></label><p className="profile-private-note">Почта используется только для входа и не отображается другим пользователям.</p><button className="primary full" disabled={profileBusy}>{profileBusy?'Сохраняем…':'Сохранить профиль'}</button></form></> : viewedProfile && <><div className="eyebrow">ПРОФИЛЬ УЧАСТНИКА</div><div className="public-profile-head">{viewedProfile.avatar_url?<img className="profile-avatar" src={viewedProfile.avatar_url} alt="Аватар"/>:<div className="profile-avatar placeholder"><UserRound size={34}/></div>}<h1>{viewedProfile.username}</h1></div><p className="public-bio">{viewedProfile.bio||'Пользователь пока ничего не рассказал о себе.'}</p>{viewedProfile.website&&<a className="profile-website" href={viewedProfile.website} target="_blank" rel="noreferrer"><Globe size={15}/> {viewedProfile.website}</a>}</>}</section></div>}
    <footer>ЭТО ЛИЗА <span>·</span> ОБЩАЯ МУЗЫКАЛЬНАЯ БИБЛИОТЕКА</footer>
  </div>;
}