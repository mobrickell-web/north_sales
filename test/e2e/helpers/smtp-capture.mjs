import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const host = "127.0.0.1";
const port = Number(process.env.E2E_SMTP_PORT ?? "2525");
const captureFile = path.resolve(
  process.env.E2E_MAIL_CAPTURE_FILE ?? "test-results/auth-mail.jsonl",
);

fs.mkdirSync(path.dirname(captureFile), { recursive: true });

function capture(message) {
  fs.appendFileSync(
    captureFile,
    `${JSON.stringify({ at: new Date().toISOString(), message })}\n`,
    "utf8",
  );
}

const server = net.createServer((socket) => {
  let inData = false;
  let pending = "";
  let dataLines = [];
  let authStep = null;

  socket.setEncoding("utf8");

  // Nodemailer waits for the server greeting before sending EHLO, so the
  // greeting must be sent on connect rather than on the first data chunk.
  socket.write("220 localhost ESMTP e2e capture\r\n");

  const handleLine = (line) => {
    if (inData) {
      if (line === ".") {
        inData = false;
        capture(dataLines.join("\n"));
        dataLines = [];
        socket.write("250 OK: queued\r\n");
      } else {
        dataLines.push(line.replace(/^\.\./, "."));
      }
      return;
    }

    if (authStep === "user") {
      authStep = "pass";
      socket.write("334 UGFzc3dvcmQ6\r\n");
      return;
    }
    if (authStep === "pass") {
      authStep = null;
      socket.write("235 2.7.0 Authentication successful\r\n");
      return;
    }

    if (/^(EHLO|HELO)\s/i.test(line)) {
      socket.write(
        "250-localhost\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 10485760\r\n",
      );
      return;
    }

    const login = /^AUTH\s+LOGIN(?:\s+(\S+))?\s*$/i.exec(line);
    if (login) {
      if (login[1]) {
        authStep = "pass";
        socket.write("334 UGFzc3dvcmQ6\r\n");
      } else {
        authStep = "user";
        socket.write("334 VXNlcm5hbWU6\r\n");
      }
      return;
    }

    if (/^AUTH\s+PLAIN(?:\s+\S+)?\s*$/i.test(line)) {
      socket.write("235 2.7.0 Authentication successful\r\n");
      return;
    }

    if (/^AUTH\s/i.test(line)) {
      socket.write("235 2.7.0 Authentication successful\r\n");
      return;
    }

    if (/^(MAIL FROM|RCPT TO|SENDFROM|SENDTO)\s/i.test(line)) {
      socket.write("250 OK\r\n");
      return;
    }

    if (/^DATA\s*$/i.test(line)) {
      inData = true;
      dataLines = [];
      socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
      return;
    }

    if (/^QUIT\s*$/i.test(line)) {
      socket.write("221 Bye\r\n");
      socket.end();
      return;
    }

    if (/^(NOOP|RSET)\s*$/i.test(line)) {
      socket.write("250 OK\r\n");
      return;
    }

    socket.write("250 OK\r\n");
  };

  socket.on("data", (chunk) => {
    pending += chunk;

    while (true) {
      const index = pending.indexOf("\r\n");
      if (index === -1) break;
      const line = pending.slice(0, index);
      pending = pending.slice(index + 2);
      handleLine(line);
    }
  });

  socket.on("error", () => {});
});

server.listen(port, host, () => {
  console.log(`SMTP capture listening on ${host}:${port}`);
});
