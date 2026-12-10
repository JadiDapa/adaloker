import "dotenv/config";
import path from "node:path";
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  isLidUser,
  type WAMessage,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import qrcode from "qrcode-terminal";
import prisma from "@/lib/prisma";
import { JobApplicationService } from "@/servers/services/job-application.service";
import { parseJobDump } from "@/lib/ai/parse-job-dump";
import { fetchPageText } from "@/lib/fetch-page-text";
import { checkGemini } from "@/lib/ai/check-gemini";
import { ApplicationSource, ApplicationStatus } from "@/generated/prisma";
import { formatDate } from "@/lib/dates";
import { textToHtml } from "@/lib/html-text";
import { isAppliedStatus, STATUS_LABEL } from "@/lib/job-labels";
import { extractedToForm, toApplicationData } from "@/servers/validators/job-application.validator";

/** Prefix that triggers an AI-dump add — e.g. "/loker Backend Engineer @ Acme, remote, ...",
 * or "/loker https://..." to scrape a job posting URL (same as the web app's URL tab). */
const TRIGGER_PREFIX = "/loker";
/** Shortcut for "/loker <link>": a slash glued straight onto a job URL — "/https://...". */
const LINK_SHORTCUT_PATTERN = /^\/(https?:\/\/\S+)$/i;
/** Replies with the chat's JID, for adding it to WHATSAPP_ALLOWED_JIDS. */
const ID_COMMAND = "/id";
/** Checks whether the shared Gemini key can still generate (quota/credit/key status). */
const AI_COMMAND = "/ai";
/** Lists every bot command. */
const HELP_COMMAND = "/help";
/** Replies with a summary of the board. */
const ME_COMMAND = "/me";
/** Lists the board newest first — "/list" (default count), "/list 20", "/list all". */
const LIST_COMMAND = "/list";
const LIST_DEFAULT_COUNT = 10;
/** Changes the status of one loker by its "/list" number — "/set 12 applied". */
const SET_COMMAND = "/set";

/** Words accepted by "/set" (lowercased, spaces/dashes/underscores stripped), including
 * the Indonesian ones. */
const STATUS_ALIASES: Record<string, ApplicationStatus> = {
  wishlist: ApplicationStatus.WISHLIST,
  baru: ApplicationStatus.WISHLIST,
  apply: ApplicationStatus.APPLIED,
  applied: ApplicationStatus.APPLIED,
  lamar: ApplicationStatus.APPLIED,
  dilamar: ApplicationStatus.APPLIED,
  oa: ApplicationStatus.OA,
  interview: ApplicationStatus.INTERVIEW,
  wawancara: ApplicationStatus.INTERVIEW,
  offer: ApplicationStatus.OFFER,
  rejected: ApplicationStatus.REJECTED,
  reject: ApplicationStatus.REJECTED,
  ditolak: ApplicationStatus.REJECTED,
  tolak: ApplicationStatus.REJECTED,
  ghosted: ApplicationStatus.GHOSTED,
  ghost: ApplicationStatus.GHOSTED,
  withdrawn: ApplicationStatus.WITHDRAWN,
  withdraw: ApplicationStatus.WITHDRAWN,
  notinterested: ApplicationStatus.NOT_INTERESTED,
  skip: ApplicationStatus.NOT_INTERESTED,
  expired: ApplicationStatus.EXPIRED,
};
/** A dump that's nothing but a single http(s) link is scraped instead of parsed as-is. */
const LONE_URL_PATTERN = /^https?:\/\/\S+$/i;

const STATUS_HELP =
  "baru, dilamar/applied, oa, interview/wawancara, offer, rejected/ditolak, ghosted, withdrawn, notinterested, expired";

/** "6281234567890:12@s.whatsapp.net" -> "6281234567890@s.whatsapp.net". */
function bareJid(jid: string) {
  return jid.replace(/:\d+(?=@)/, "").toLowerCase();
}

/** WHATSAPP_ALLOWED_JIDS: JID (grup/pribadi) atau nomor telepon, dipisah koma.
 * Kosong = tidak ada yang diterima. JID grup berarti semua anggotanya diterima. */
const ALLOWED = new Set(
  (process.env.WHATSAPP_ALLOWED_JIDS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => (entry.includes("@") ? bareJid(entry) : entry.replace(/\D/g, ""))),
);

function isAllowed(chatJid: string, senderPhoneJid: string | undefined) {
  if (ALLOWED.has(bareJid(chatJid))) return true;
  if (!senderPhoneJid) return false;
  const jid = bareJid(senderPhoneJid);
  return ALLOWED.has(jid) || ALLOWED.has(jid.split("@")[0]);
}

const AUTH_DIR = path.join(__dirname, "auth");
const logger = pino({ level: process.env.WHATSAPP_LOG_LEVEL || "warn" });

/** Some chats address people by an opaque `@lid` instead of their phone number —
 * when that's the case, Baileys puts the real phone-number JID in `participantPn`
 * (groups) / `senderPn` (direct chats). */
function resolveSenderPhoneJid(msg: WAMessage): string | undefined {
  const participant = msg.key.participant ?? msg.key.remoteJid;
  if (!participant) return undefined;
  if (isLidUser(participant)) return msg.key.participantPn ?? msg.key.senderPn;
  return participant;
}

function extractText(msg: WAMessage): string | undefined {
  const m = msg.message;
  if (!m) return undefined;
  return (
    m.conversation ??
    m.extendedTextMessage?.text ??
    m.imageMessage?.caption ??
    m.videoMessage?.caption ??
    undefined
  );
}

async function connect() {
  if (ALLOWED.size === 0) {
    console.warn("WHATSAPP_ALLOWED_JIDS is empty — every message will be ignored.");
  }

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  const sock = makeWASocket({
    auth: state,
    logger,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("Scan this QR code with the bot's WhatsApp account:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "close") {
      const statusCode = (lastDisconnect?.error as Boom | undefined)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log("Connection closed", statusCode, shouldReconnect ? "— reconnecting" : "— logged out");
      if (shouldReconnect) connect();
    } else if (connection === "open") {
      console.log("Connected to WhatsApp.");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      try {
        await handleMessage(sock, msg);
      } catch (error) {
        console.error("Failed to handle message", error);
        // Tell the sender instead of going silent — almost always the DB being
        // unreachable or a pending migration (see the console for the real error).
        const remoteJid = msg.key.remoteJid;
        if (remoteJid && isAllowed(remoteJid, resolveSenderPhoneJid(msg))) {
          await sock
            .sendMessage(
              remoteJid,
              { text: "⚠️ Something went wrong on the bot's side (database/AI unreachable). Try again in a bit." },
              { quoted: msg },
            )
            .catch(() => {});
        }
      }
    }
  });
}

async function handleMessage(sock: ReturnType<typeof makeWASocket>, msg: WAMessage) {
  const remoteJid = msg.key.remoteJid;
  if (!remoteJid || msg.key.fromMe) return;
  // Status broadcasts and channels are never commands.
  if (remoteJid === "status@broadcast" || remoteJid.endsWith("@newsletter")) return;

  const text = extractText(msg)?.trim();
  if (!text) return;

  const senderPhoneJid = resolveSenderPhoneJid(msg);
  if (!isAllowed(remoteJid, senderPhoneJid)) {
    // Diam saja ke pengirim; JID dicatat supaya pemilik bisa menyalinnya ke env.
    if (text.startsWith("/")) {
      console.warn(`Ignored command from ${senderPhoneJid ?? "?"} in ${remoteJid} (not allowlisted)`);
    }
    return;
  }

  const reply = (t: string) => sock.sendMessage(remoteJid, { text: t }, { quoted: msg });
  const lowerText = text.toLowerCase();

  if (lowerText === HELP_COMMAND) {
    await reply(
      [
        "🤖 Adaloker bot commands",
        `${TRIGGER_PREFIX} <text> — add a loker from a job posting/notes`,
        `${TRIGGER_PREFIX} <link> — add a loker by scraping the job page`,
        "/<link> — same, shorter, e.g. /https://glints.com/...",
        `${LIST_COMMAND} — newest 10 loker (${LIST_COMMAND} 20, ${LIST_COMMAND} all for more)`,
        `${LIST_COMMAND} <status> — filter by status, e.g. ${LIST_COMMAND} baru, ${LIST_COMMAND} dilamar all`,
        `${SET_COMMAND} <#> <status> — change the status, e.g. ${SET_COMMAND} 12 lamar`,
        `   statuses: ${STATUS_HELP}`,
        `${ME_COMMAND} — board summary`,
        `${AI_COMMAND} — check if the Gemini AI key still works / has quota`,
        `${ID_COMMAND} — this chat's JID (for WHATSAPP_ALLOWED_JIDS)`,
        `${HELP_COMMAND} — this list`,
      ].join("\n"),
    );
    return;
  }

  if (lowerText === ID_COMMAND) {
    await reply(`Chat JID: ${remoteJid}`);
    return;
  }

  const isAiCommand = lowerText === AI_COMMAND;
  const isMeCommand = lowerText === ME_COMMAND;
  const isListCommand = lowerText === LIST_COMMAND || lowerText.startsWith(`${LIST_COMMAND} `);
  const isSetCommand = lowerText === SET_COMMAND || lowerText.startsWith(`${SET_COMMAND} `);
  const linkShortcutUrl = text.match(LINK_SHORTCUT_PATTERN)?.[1];
  const isLokerCommand =
    lowerText === TRIGGER_PREFIX ||
    lowerText.startsWith(`${TRIGGER_PREFIX} `) ||
    lowerText.startsWith(`${TRIGGER_PREFIX}\n`) ||
    Boolean(linkShortcutUrl);
  if (!isAiCommand && !isMeCommand && !isListCommand && !isSetCommand && !isLokerCommand) return;

  // Each check spends a few tokens on the Gemini key.
  if (isAiCommand) {
    const health = await checkGemini();
    await reply(
      [
        `${health.ok ? "✅" : "❌"} Gemini: ${health.message}`,
        "Google doesn't expose a remaining-credit number via the API — see usage/spend at https://aistudio.google.com/usage",
      ].join("\n"),
    );
    return;
  }

  if (isMeCommand) {
    const overview = await JobApplicationService.getOverview();
    const { latest, nearestInterview } = overview;

    await reply(
      [
        "📊 Your job tracking",
        `Total loker: ${overview.total}`,
        `Dilamar: ${overview.applied}`,
        `Baru: ${overview.wishlisted}`,
        latest
          ? `Latest loker: ${latest.position} @ ${latest.company} (${formatDate(latest.foundAt)})`
          : "Latest loker: none yet",
        nearestInterview
          ? `Nearest wawancara: ${nearestInterview.position} @ ${nearestInterview.company} — ${formatDate(nearestInterview.appliedAt)}`
          : "Nearest wawancara: none scheduled",
      ].join("\n"),
    );
    return;
  }

  if (isListCommand) {
    // Args in any order: a count ("20"), "all", and/or a status filter using the same
    // words as /set ("applied", "--wawancara", "not interested").
    let take: number | undefined = LIST_DEFAULT_COUNT;
    const statusWords: string[] = [];
    for (const rawArg of lowerText.slice(LIST_COMMAND.length).trim().split(/\s+/).filter(Boolean)) {
      const arg = rawArg.replace(/^-+/, "");
      if (arg === "all") take = undefined;
      else if (/^\d+$/.test(arg)) take = Number(arg);
      else statusWords.push(arg);
    }
    const status = statusWords.length
      ? STATUS_ALIASES[statusWords.join("").replace(/[-_]/g, "")]
      : undefined;
    if ((take !== undefined && take < 1) || (statusWords.length && !status)) {
      await reply(
        `Send "${LIST_COMMAND}", "${LIST_COMMAND} 20", "${LIST_COMMAND} all", or add a status to filter, e.g. "${LIST_COMMAND} dilamar" / "${LIST_COMMAND} baru 20".\nStatuses: ${STATUS_HELP}`,
      );
      return;
    }

    const [total, applications] = await Promise.all([
      JobApplicationService.count({ status }),
      JobApplicationService.list({ status, take }),
    ]);
    if (total === 0) {
      await reply(
        status
          ? `No loker with status ${STATUS_LABEL[status]}.`
          : `No loker yet — add one with "${TRIGGER_PREFIX}".`,
      );
      return;
    }
    const filterSuffix = status ? ` ${STATUS_LABEL[status].toLowerCase()}` : "";

    const lines = applications.flatMap((app) => {
      const title = `#${app.number} ${app.company} - ${app.position}`;
      if (isAppliedStatus(app.status)) return [`${title} ✅ ${STATUS_LABEL[app.status]}`];
      if (app.status !== ApplicationStatus.WISHLIST) return [`${title} — ${STATUS_LABEL[app.status]}`];
      return [title, `   ${app.jobUrl ?? "(no link)"}`];
    });

    const header = `📋 Loker${status ? ` — ${STATUS_LABEL[status]}` : ""} (${applications.length} of ${total}, ✅ = applied)
Change status: "${SET_COMMAND} <#> dilamar"`;
    const footer =
      applications.length < total
        ? `\nSend "${LIST_COMMAND} ${Math.min(total, applications.length + LIST_DEFAULT_COUNT)}${filterSuffix}" or "${LIST_COMMAND} all${filterSuffix}" for more.`
        : undefined;

    await reply([header, ...lines, footer].filter(Boolean).join("\n"));
    return;
  }

  if (isSetCommand) {
    const usage = `Send "${SET_COMMAND} <#> <status>", e.g. "${SET_COMMAND} 12 dilamar" (# from "${LIST_COMMAND}").
Statuses: ${STATUS_HELP}`;
    const [numberArg, ...statusWords] = lowerText.slice(SET_COMMAND.length).trim().split(/\s+/);
    const number = Number(numberArg?.replace(/^#/, ""));
    const status = STATUS_ALIASES[statusWords.join("").replace(/[-_]/g, "")];
    if (!Number.isInteger(number) || number < 1 || !status) {
      await reply(usage);
      return;
    }

    const application = await JobApplicationService.getByNumber(number);
    if (!application) {
      await reply(`There's no loker #${number} — check "${LIST_COMMAND}".`);
      return;
    }

    // The service stamps the applied date and statusUpdatedAt.
    await JobApplicationService.update(application.id, { status });

    await reply(`#${number} ${application.company} - ${application.position} → ${STATUS_LABEL[status]} ✅`);
    return;
  }

  const dumpText = linkShortcutUrl ?? text.slice(TRIGGER_PREFIX.length).trim();
  if (!dumpText) {
    await reply(`Send "${TRIGGER_PREFIX}" followed by the job posting/email/notes to add it.`);
    return;
  }

  const isUrlDump = LONE_URL_PATTERN.test(dumpText);

  let textToParse = dumpText;
  if (isUrlDump) {
    try {
      textToParse = await fetchPageText(dumpText);
    } catch (err) {
      await reply(err instanceof Error ? err.message : "Couldn't fetch that page.");
      return;
    }
    if (!textToParse.trim()) {
      await reply("That page had no readable text to extract from — try pasting the details as text instead.");
      return;
    }
  }

  let extracted;
  try {
    extracted = await parseJobDump(textToParse);
  } catch {
    await reply(
      isUrlDump
        ? "Couldn't parse that page — some sites (e.g. LinkedIn) block scraping. Try pasting the details as text instead."
        : "Couldn't parse that into a job application — try including more details (company, role, etc).",
    );
    return;
  }

  const data = toApplicationData(extractedToForm(extracted));
  const created = await JobApplicationService.create({
    ...data,
    jobUrl: data.jobUrl ?? (isUrlDump ? dumpText : null),
    notes: extracted.notes ? textToHtml(extracted.notes) : null,
    source: isUrlDump ? ApplicationSource.URL_DUMP : ApplicationSource.AI_DUMP,
    rawDumpText: dumpText,
  });

  const lines = [
    `Added as #${created.number} ✅`,
    `${created.position} @ ${created.company}`,
    created.location ? `Location: ${created.location}` : undefined,
    created.salary ? `Salary: ${created.salary}` : undefined,
    created.deadline ? `Deadline: ${formatDate(created.deadline)}` : undefined,
    created.sourcePlatform ? `Source: ${created.sourcePlatform}` : undefined,
    `Status: ${STATUS_LABEL[created.status]}`,
    extracted.notes ? `Notes: ${extracted.notes}` : undefined,
  ].filter(Boolean);

  await reply(lines.join("\n"));
}

connect().catch((error) => {
  console.error("Failed to start WhatsApp bot", error);
  process.exit(1);
});

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});
