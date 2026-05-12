/**
 * `.env.local`의 DATABASE_URL이 파싱·DNS에서 되는지 확인합니다.
 * 비밀번호는 출력하지 않습니다.
 *
 * 사용: npm run db:check-url
 */
import { config } from "dotenv";
import dns from "node:dns/promises";

config({ path: ".env.local" });

async function main() {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) {
    console.error("DATABASE_URL이 비어 있습니다.");
    process.exit(1);
  }

  console.log("DATABASE_URL 길이:", raw.length, "글자");
  const atCount = (raw.match(/@/g) ?? []).length;
  if (atCount > 1) {
    console.warn(
      "경고: `@` 문자가 여러 개입니다. 비밀번호에 `@`가 들어가면 URI가 깨져 호스트가 잘못 잡힐 수 있습니다. 비밀번호를 URL 인코딩하거나 특수문자 없는 비밀번호로 바꾸세요.",
    );
  }

  let hostname = "";
  let port = "";
  try {
    const u = new URL(raw);
    hostname = u.hostname;
    port = u.port || "(기본)";
    console.log("파싱된 호스트:", hostname);
    console.log("파싱된 포트:", port);
    console.log("DB 사용자명:", u.username || "(없음)");
  } catch (e) {
    console.error("URL 파싱 실패 — DATABASE_URL 형식이 잘못되었을 수 있습니다.", e);
    process.exit(1);
  }

  try {
    const r = await dns.lookup(hostname);
    console.log("DNS 조회 성공:", r.address, r.family === 4 ? "IPv4" : "IPv6");
  } catch (e) {
    console.error(
      "DNS 조회 실패(getaddrinfo ENOTFOUND와 동일 계열) — 이 PC/망에서 위 호스트를 찾지 못합니다.",
      e instanceof Error ? e.message : e,
    );
    console.error(
      "\n다음을 시도해 보세요:\n- Supabase: 프로젝트 ref·URI 재복사, Connect → Session pooler · IPv4 · 5432\n- DNS가 계속 안 되면 Neon 등 다른 Postgres `DATABASE_URL` 사용\n- VPN 끄기 / 다른 Wi-Fi\n- 비밀번호 특수문자 URL 인코딩",
    );
    process.exit(1);
  }

  console.log(
    "\n여기까지 나오면 형식·DNS는 통과한 것입니다. 그래도 앱에서 실패하면 npm run db:push 후 서버 재시작을 하세요.",
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
