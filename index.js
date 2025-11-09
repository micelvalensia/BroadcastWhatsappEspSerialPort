import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from "@whiskeysockets/baileys"
import P from "pino"
import qrcode from "qrcode-terminal"
import { SerialPort, ReadlineParser } from "serialport"

const connectWA = async () => {
  const { state, saveCreds } = await useMultiFileAuthState("session_auth")
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, P().child({ level: "fatal" })),
    },
    logger: P({ level: "silent" }),
    browser: ["Ubuntu", "Chrome", "22.04"],
  })

  sock.ev.on("creds.update", saveCreds)

  sock.ev.on("connection.update", (update) => {
    const { connection, qr } = update

    if (qr) {
      console.log("📱 Scan QR di WhatsApp (Perangkat Tertaut):")
      qrcode.generate(qr, { small: true })
    }

    if (connection === "open") {
      console.log("✅ WhatsApp Connected!")
      listenSerial(sock)
    } else if (connection === "close") {
      console.log("❌ Disconnected, reconnecting...")
      connectWA()
    }
  })
}

function listenSerial(sock) {
  const port = new SerialPort({
    path: "/dev/ttyUSB0", 
    baudRate: 115200,
  })

  const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }))

  parser.on("data", async (data) => {
    const msg = data.trim()
    console.log("📩 Data dari ESP32:", msg)

    if (msg === "BUTTON_PRESSED") {
      console.log("🚀 Tombol ditekan! Kirim broadcast WA...")

      const broadcastList = [
        "6282112923015@s.whatsapp.net",
      ]

      for (const jid of broadcastList) {
        await sock.sendMessage(jid, { text: "Tombol ditekan di ESP32 🔘" })
      }

      console.log("✅ Pesan dikirim ke semua penerima!")
    }
  })
}

connectWA()
