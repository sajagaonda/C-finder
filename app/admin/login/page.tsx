'use client'
import {FormEvent,useState} from 'react'
import {useRouter} from 'next/navigation'
import styles from '../admin.module.css'
const API = (
  process.env.NEXT_PUBLIC_CFINDER_API_BASE_URL ??
  (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8787')
).replace(/\/+$/, '')
export default function AdminLogin(){
 const router=useRouter(),[loginId,setLoginId]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('')
  try{const r=await fetch(`${API}/api/v1/admin/login`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({loginId,password})});const d=await r.json();if(!r.ok)throw new Error(d.error||'로그인에 실패했습니다.');router.replace('/admin/')}
  catch(err){setError(err instanceof Error?err.message:'로그인 오류')}
  finally{setBusy(false)}
 }
 return <main className={styles.loginPage}><form className={styles.loginCard} onSubmit={submit}>
  <div className={styles.brand}>C-FINDER</div><h1>관리자 로그인</h1><p>회사 관리자 계정으로 로그인하세요.</p>
  <label>관리자 아이디<input autoComplete="username" value={loginId} onChange={e=>setLoginId(e.target.value)} required/></label>
  <label>비밀번호<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>
  {error&&<div className={styles.error}>{error}</div>}<button disabled={busy}>{busy?'로그인 중...':'로그인'}</button>
 </form></main>
}
