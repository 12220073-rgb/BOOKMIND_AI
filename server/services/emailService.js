const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

exports.sendVerificationEmail = async (to, code) => {
  await transporter.sendMail({
    from: `"BookMind AI" <${process.env.EMAIL_USER}>`,
    to,
    subject: "BookMind Email Verification Code",
    html: `
      <div style="font-family: Arial; line-height: 1.6;">
        <h2>Verify your BookMind account</h2>
        <p>Your verification code is:</p>
        <h1 style="letter-spacing: 4px;">${code}</h1>
        <p>This code will expire in 10 minutes.</p>
      </div>
    `,
  });
};