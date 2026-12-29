const nodemailer = require('nodemailer');

// Singleton para el transporter
let transporter = null;

const createTransporter = async () => {
  if (transporter) return transporter;

  // Si tenemos configurado un SMTP en .env (ej. Brevo, Resend, Gmail)
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return transporter;
  }

  // Fallback para desarrollo: Cuenta de prueba automática de Ethereal Email
  console.log('Generando cuenta de prueba Ethereal para correos...');
  const testAccount = await nodemailer.createTestAccount();
  
  transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });

  return transporter;
};

// Registro en memoria para pruebas automatizadas (sin tráfico SMTP real)
const sentTestEmails = [];

const sendEmail = async (options) => {
  try {
    const fromAddress =
      process.env.SMTP_FROM ||
      (process.env.SMTP_USER ? `"JYF Lab" <${process.env.SMTP_USER}>` : '"JYF Lab" <no-reply@jyflab.com>');

    const mailOptions = {
      from: fromAddress,
      to: options.to,
      subject: options.subject,
      html: options.html,
    };

    if (process.env.NODE_ENV === 'test' && !process.env.SMTP_HOST) {
      sentTestEmails.push(mailOptions);
      return true;
    }

    const mailTransporter = await createTransporter();

    const info = await mailTransporter.sendMail(mailOptions);
    
    console.log(`Mensaje enviado: ${info.messageId}`);
    
    // Si usamos ethereal, mostramos el link para ver el mail en consola
    if (!process.env.SMTP_HOST) {
      console.log(`✉️ Ver correo de prueba: ${nodemailer.getTestMessageUrl(info)}`);
    }

    return true;
  } catch (error) {
    console.error('Error al enviar correo: ', error);
    return false;
  }
};

module.exports = { sendEmail, sentTestEmails };
