# 도메인 연결

Qook VQD는 `qook.io`의 하위 도메인 **`vqd.qook.io`** 로 연결되어 있습니다.

- 서비스 주소: https://vqd.qook.io/
- Vercel 기본 주소: https://qook-vqd.vercel.app/ (계속 열립니다)

2026-12-18에 두 주소 모두 정상 응답(HTTP 200)하는 것을 확인했습니다.

## 현재 DNS 레코드

`qook.io` 도메인 관리 화면의 `qooklab` 묶음에 레코드 3개가 있습니다. 이 프로젝트가 쓰는 것은 `vqd` 하나입니다.

| Host | Type | Value | TTL | 용도 |
|---|---|---|---|---|
| `vqd` | CNAME | `a91045ad0fee5206.vercel-dns-017.com.` | 30분 | **이 프로젝트** (Vercel) |
| `llm` | CNAME | `qook-llm-playground.onrender.com` | 30분 | 다른 프로젝트 (Render) |
| `llm2` | CNAME | `jemini-cli-1127-3b7cf.firebaseapp.com` | 30분 | 다른 프로젝트 (Firebase) |

`llm`, `llm2`는 이 저장소와 무관합니다. 이 프로젝트 작업 중에는 건드리지 않습니다.

## 연결 방식

1. Vercel 프로젝트(`qook-vqd`) → Settings → Domains에서 `vqd.qook.io`를 추가합니다.
2. Vercel이 이 프로젝트 전용 CNAME 값(`…vercel-dns-017.com.`)을 보여줍니다.
3. 도메인 관리 화면에서 Host `vqd`, Type `CNAME`, Value에 그 값을 넣어 레코드를 만듭니다.
4. DNS가 퍼지면 Vercel이 HTTPS 인증서를 자동으로 발급하고 갱신합니다.

CNAME 값은 Vercel이 프로젝트마다 다르게 주는 값입니다. 다른 문서에 흔히 나오는 `cname.vercel-dns.com`으로 바꾸지 말고, Vercel 화면에 표시된 값을 그대로 씁니다.

## 연결 확인

```powershell
nslookup -type=CNAME vqd.qook.io
```

`canonical name = a91045ad0fee5206.vercel-dns-017.com` 이 나오면 DNS는 정상입니다.

```powershell
curl.exe -sI https://vqd.qook.io/
```

`HTTP/1.1 200 OK`와 `X-Vercel-Id` 헤더가 보이면 Vercel까지 연결된 것입니다. `http://`로 열면 `https://`로 자동 이동(308)합니다.

## 주소가 둘일 때 알아둘 점

- **코드 변경은 필요 없습니다.** 코드에 주소가 고정된 곳이 없어서 어느 주소로 열어도 같은 화면이 나옵니다.
- **앱 설치는 주소별로 따로입니다.** 브라우저는 주소가 다르면 다른 앱으로 봅니다. `qook-vqd.vercel.app`에서 설치한 앱은 그대로 그 주소로 열리므로, 새 주소를 쓰려면 `vqd.qook.io`에서 다시 설치합니다.
- **효과음 설정과 최근 본 종목도 주소별로 따로 저장됩니다.** 브라우저 저장소가 주소 단위이기 때문입니다.
- **자동 수집(크론)은 영향이 없습니다.** Vercel이 프로젝트 내부에서 `/api/cron`을 호출하므로 도메인과 무관합니다.
- **한 주소로 모으고 싶다면** Vercel → Settings → Domains에서 `qook-vqd.vercel.app`이 `vqd.qook.io`로 이동(redirect)하도록 설정할 수 있습니다. 현재는 설정하지 않았습니다.

## 문제가 생겼을 때

| 증상 | 확인할 것 |
|---|---|
| 주소가 열리지 않음 | `nslookup` 결과가 위 CNAME 값과 같은지 확인. 레코드를 고친 직후라면 TTL(30분)만큼 기다립니다. |
| Vercel에 "Invalid Configuration" 표시 | Vercel 화면에 나온 CNAME 값과 DNS의 Value가 글자 하나까지 같은지 확인. |
| 인증서 경고가 뜸 | DNS가 연결된 직후에는 인증서 발급에 몇 분 걸립니다. 계속되면 Vercel Domains 화면에서 도메인 상태를 확인합니다. |
| 다른 사이트가 열림 | `vqd` 레코드가 중복으로 있거나 A 레코드가 함께 있는지 확인. 같은 Host에는 CNAME 하나만 둡니다. |
