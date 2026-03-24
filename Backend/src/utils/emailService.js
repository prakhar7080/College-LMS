// utils/emailService.js
// Email service for sending OTP and password reset emails

// Get SendGrid API key from various sources
const getSendGridApiKey = () => {
  return process.env.SENDGRID_API_KEY || 
         (process.env.EMAIL_SERVICE === 'sendgrid' && process.env.EMAIL_PASS ? process.env.EMAIL_PASS : null) ||
         (process.env.EMAIL_HOST === 'smtp.sendgrid.net' && process.env.EMAIL_PASS ? process.env.EMAIL_PASS : null);
};

// Check if email service is enabled
const isEmailEnabled = () => {
  const hasEmailEnabled = process.env.EMAIL_ENABLED === 'true';
  const hasSendGrid = !!getSendGridApiKey();
  // Support both SMTP_* and EMAIL_* variable naming conventions
  const hasSMTP = !!(process.env.SMTP_HOST || process.env.EMAIL_HOST);
  
  // Log email configuration status (only once on first check)
  if (!isEmailEnabled._logged) {
    const sendGridKey = getSendGridApiKey();
    console.log('\n📧 Email Service Configuration:');
    console.log(`  EMAIL_ENABLED: ${process.env.EMAIL_ENABLED || 'not set'}`);
    console.log(`  SENDGRID_API_KEY: ${sendGridKey ? 'set (from SENDGRID_API_KEY or EMAIL_PASS)' : 'not set'}`);
    console.log(`  SMTP_HOST: ${process.env.SMTP_HOST || 'not set'}`);
    console.log(`  EMAIL_HOST: ${process.env.EMAIL_HOST || 'not set'}`);
    if (process.env.EMAIL_HOST === 'smtp.sendgrid.net') {
      console.log(`  ⚠️  Detected SendGrid SMTP - will use SendGrid API instead (more reliable)`);
    }
    console.log(`  Email Service: ${hasEmailEnabled || hasSendGrid || hasSMTP ? 'ENABLED' : 'DISABLED (Mock Mode)'}\n`);
    isEmailEnabled._logged = true;
  }
  
  return hasEmailEnabled || hasSendGrid || hasSMTP;
};

// Mock email sending (for development / fallback)
const mockSendEmail = (to, subject, html, otp = null, reason = 'EMAIL_ENABLED is false or no email service configured') => {
  console.log('='.repeat(60));
  console.log('📧 EMAIL (MOCK MODE)');
  console.log('='.repeat(60));
  console.log(`To: ${to}`);
  console.log(`Subject: ${subject}`);
  if (otp) {
    console.log(`OTP Code: ${otp}`);
  }
  console.log('='.repeat(60));
  console.log('HTML Content:');
  console.log(html);
  console.log('='.repeat(60));
  console.log('\n⚠️  To enable real email sending, configure one of:');
  console.log('   - EMAIL_ENABLED=true');
  console.log('   - SENDGRID_API_KEY=your_sendgrid_api_key');
  console.log('   - SMTP_HOST=your_smtp_host (with SMTP_USER, SMTP_PASS, etc.)');
  console.log('='.repeat(60) + '\n');
  
  const result = {
    mocked: true,
    reason,
  };
  
  if (otp) {
    result.otp = otp; // Include OTP in mock mode for development
  }
  
  return result;
};

// Check if error is a network/internet connection error
const isNetworkError = (error) => {
  if (!error) return false;
  
  const errorCode = error.code || error.errno || '';
  const errorMessage = (error.message || '').toLowerCase();
  
  // Common network error codes
  const networkErrorCodes = [
    'ENOTFOUND',      // DNS lookup failed
    'ECONNREFUSED',   // Connection refused
    'ETIMEDOUT',      // Connection timeout
    'EHOSTUNREACH',   // Host unreachable
    'ENETUNREACH',    // Network unreachable
    'ECONNRESET',     // Connection reset
    'EAI_AGAIN',      // DNS lookup failed (temporary)
    'ESOCKET',        // Socket error
  ];
  
  // Check error code
  if (networkErrorCodes.includes(errorCode)) {
    return true;
  }
  
  // Check error message for network-related keywords
  const networkKeywords = [
    'network',
    'internet',
    'connection',
    'timeout',
    'dns',
    'unreachable',
    'refused',
    'failed to connect',
    'getaddrinfo',
    'socket',
  ];
  
  return networkKeywords.some(keyword => errorMessage.includes(keyword));
};

// Send OTP email for email verification
export const sendOTP = async (email, otp) => {
  try {
    if (!isEmailEnabled()) {
      return mockSendEmail(
        email,
        'Verify Your Email - College LMS',
        generateOTPEmailHTML(otp),
        otp
      );
    }

    // Try SendGrid API first if available (more reliable than SMTP)
    const sendGridKey = getSendGridApiKey();
    if (sendGridKey) {
      try {
        return await sendViaSendGrid(
          email,
          'Verify Your Email - College LMS',
          generateOTPEmailHTML(otp),
          otp,
          sendGridKey
        );
      } catch (sendGridError) {
        console.error('SendGrid failed, error details:', sendGridError.message);
        
        // Check if it's a network error
        if (isNetworkError(sendGridError)) {
          return {
            mocked: false,
            networkError: true,
            error: 'No internet connection. Please check your network and try again.',
          };
        }

        // In development, fall back to mock so OTP verification still works.
        // Common failure: sender address not verified in SendGrid.
        if (process.env.NODE_ENV !== 'production' || process.env.EXPOSE_DEBUG_OTP === 'true') {
          return mockSendEmail(
            email,
            'Verify Your Email - College LMS',
            generateOTPEmailHTML(otp),
            otp,
            `SendGrid failed: ${sendGridError?.message || 'unknown error'}`
          );
        }

        // In production, fail hard so misconfiguration doesn't go unnoticed.
        throw sendGridError;
      }
    }

    // Try SMTP if configured (support both SMTP_* and EMAIL_* variables)
    // Skip SMTP if it's SendGrid (use API instead)
    const emailHost = process.env.SMTP_HOST || process.env.EMAIL_HOST;
    if (emailHost && emailHost !== 'smtp.sendgrid.net') {
      return await sendViaSMTP(
        email,
        'Verify Your Email - College LMS',
        generateOTPEmailHTML(otp),
        otp
      );
    }

    // Fallback to mock
    return mockSendEmail(
      email,
      'Verify Your Email - College LMS',
      generateOTPEmailHTML(otp),
      otp
    );
  } catch (error) {
    console.error('❌ Error sending OTP email:', error.message);
    
    // Check if it's a network error
    if (isNetworkError(error)) {
      return {
        mocked: false,
        networkError: true,
        error: 'No internet connection. Please check your network and try again.',
      };
    }
    
    // Re-throw the error so it can be handled by the controller
    throw error;
  }
};

// Send password reset OTP email
export const sendPasswordResetOTP = async (email, otp) => {
  try {
    if (!isEmailEnabled()) {
      return mockSendEmail(
        email,
        'Password Reset - College LMS',
        generatePasswordResetEmailHTML(otp),
        otp
      );
    }

    // Try SendGrid API first if available (more reliable than SMTP)
    const sendGridKey = getSendGridApiKey();
    if (sendGridKey) {
      return await sendViaSendGrid(
        email,
        'Password Reset - College LMS',
        generatePasswordResetEmailHTML(otp),
        otp,
        sendGridKey
      );
    }

    // Try SMTP if configured (support both SMTP_* and EMAIL_* variables)
    // Skip SMTP if it's SendGrid (use API instead)
    const emailHost = process.env.SMTP_HOST || process.env.EMAIL_HOST;
    if (emailHost && emailHost !== 'smtp.sendgrid.net') {
      return await sendViaSMTP(
        email,
        'Password Reset - College LMS',
        generatePasswordResetEmailHTML(otp),
        otp
      );
    }

    // Fallback to mock
    return mockSendEmail(
      email,
      'Password Reset - College LMS',
      generatePasswordResetEmailHTML(otp),
      otp
    );
  } catch (error) {
    console.error('Error sending password reset email:', error);
    // Return mock result on error
    return mockSendEmail(
      email,
      'Password Reset - College LMS',
      generatePasswordResetEmailHTML(otp),
      otp
    );
  }
};

// Send contact form email
export const sendContactEmail = async ({ name, email, subject, message }) => {
  try {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@college-lms.com';
    const html = generateContactEmailHTML({ name, email, subject, message });

    if (!isEmailEnabled()) {
      console.log('='.repeat(60));
      console.log('📧 CONTACT FORM (MOCK MODE)');
      console.log('='.repeat(60));
      console.log(`From: ${name} <${email}>`);
      console.log(`To: ${adminEmail}`);
      console.log(`Subject: ${subject}`);
      console.log(`Message: ${message}`);
      console.log('='.repeat(60));
      
      return {
        mocked: true,
        reason: 'EMAIL_ENABLED is false or no email service configured'
      };
    }

    // Try SendGrid API first if available (more reliable than SMTP)
    const sendGridKey = getSendGridApiKey();
    if (sendGridKey) {
      return await sendViaSendGrid(adminEmail, `Contact Form: ${subject}`, html, null, sendGridKey);
    }

    // Try SMTP if configured (support both SMTP_* and EMAIL_* variables)
    // Skip SMTP if it's SendGrid (use API instead)
    const emailHost = process.env.SMTP_HOST || process.env.EMAIL_HOST;
    if (emailHost && emailHost !== 'smtp.sendgrid.net') {
      return await sendViaSMTP(adminEmail, `Contact Form: ${subject}`, html);
    }

    // Fallback to mock
    return {
      mocked: true,
      reason: 'No email service configured'
    };
  } catch (error) {
    console.error('Error sending contact email:', error);
    return {
      mocked: true,
      reason: 'Email service error'
    };
  }
};

// Send via SendGrid API (more reliable than SMTP)
const sendViaSendGrid = async (to, subject, html, otp = null, apiKey = null) => {
  try {
    const sgMail = await import('@sendgrid/mail');
    const key = apiKey || process.env.SENDGRID_API_KEY;
    
    if (!key) {
      throw new Error('SendGrid API key not found');
    }
    
    sgMail.default.setApiKey(key);

    // Get from email address from various sources
    const defaultFromEmail = 'prakhargupta3510@gmail.com';
    const fromEmail =
      process.env.SENDGRID_FROM_EMAIL ||
      process.env.EMAIL_FROM_ADDRESS ||
      process.env.SMTP_FROM ||
      defaultFromEmail;

    if (
      fromEmail === defaultFromEmail &&
      !process.env.SENDGRID_FROM_EMAIL &&
      !process.env.EMAIL_FROM_ADDRESS &&
      !process.env.SMTP_FROM
    ) {
      console.warn(
        '⚠️ SendGrid "from" email is using a backend default. Set `SENDGRID_FROM_EMAIL` to a verified sender in SendGrid settings.'
      );
    }

    console.log(`📧 Attempting to send email via SendGrid API:`);
    console.log(`   From: ${fromEmail}`);
    console.log(`   To: ${to}`);
    console.log(`   Subject: ${subject}`);

    const msg = {
      to,
      from: fromEmail,
      subject,
      html,
    };

    const response = await sgMail.default.send(msg);
    console.log(`✅ Email sent successfully via SendGrid API to ${to}`);
    console.log(`   Response status: ${response[0]?.statusCode || 'N/A'}`);
    // Include OTP in the return value; it will only be exposed to clients when
    // `EXPOSE_DEBUG_OTP`/`NODE_ENV` allows it (see authController).
    return { mocked: false, success: true, otp };
  } catch (error) {
    console.error('❌ SendGrid API error:', error.message);
    if (error.response) {
      console.error('   Status Code:', error.response.status);
      console.error('   Response Body:', JSON.stringify(error.response.body, null, 2));
      
      // Log specific error messages
      if (error.response.body?.errors) {
        error.response.body.errors.forEach((err, idx) => {
          console.error(`   Error ${idx + 1}: ${err.message} (Field: ${err.field || 'N/A'})`);
        });
      }
      
      // Common SendGrid errors
      if (error.response.status === 403) {
        console.error('   ⚠️  SendGrid API key might be invalid or lacks permissions');
      } else if (error.response.status === 400) {
        const firstError = error.response.body?.errors?.[0];
        if (firstError?.message?.includes('from')) {
          console.error('   ⚠️  The "from" email address is not verified in SendGrid');
          console.error('   💡 Please verify your sender email in SendGrid dashboard');
        }
      }
    }
    
    // Check if it's a network error and re-throw it
    if (isNetworkError(error)) {
      throw error;
    }
    
    // Re-throw SendGrid API errors so they can be handled properly
    throw error;
  }
};

// Send via SMTP (using nodemailer)
// Supports both SMTP_* and EMAIL_* variable naming conventions
const sendViaSMTP = async (to, subject, html, otp = null) => {
  // Support both SMTP_* and EMAIL_* variable naming conventions
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  
  try {
    const nodemailer = await import('nodemailer');

    const port = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587');
    const secure = process.env.SMTP_SECURE === 'true' || process.env.EMAIL_SECURE === 'true';
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    const from = process.env.SMTP_FROM || process.env.EMAIL_FROM_ADDRESS || process.env.EMAIL_FROM_NAME || 'noreply@cyberaware.com';

    if (!host || !user || !pass) {
      throw new Error('Missing required SMTP configuration: host, user, or password');
    }

    const transporter = nodemailer.default.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
      // Add connection timeout settings
      connectionTimeout: 10000, // 10 seconds
      greetingTimeout: 10000,
      socketTimeout: 10000,
      // Try alternative ports if connection fails
      tls: {
        rejectUnauthorized: false
      }
    });

    await transporter.sendMail({
      from,
      to,
      subject,
      html,
    });

    console.log(`✅ Email sent successfully via SMTP to ${to}`);
    return { mocked: false };
  } catch (error) {
    console.error('SMTP error:', error);
    // If it's a SendGrid SMTP connection issue, suggest using API
    if (host === 'smtp.sendgrid.net') {
      console.error('💡 Tip: SendGrid SMTP can be unreliable. Consider using SendGrid API instead by setting SENDGRID_API_KEY=your_api_key');
    }
    
    // Check if it's a network error and re-throw it
    if (isNetworkError(error)) {
      throw error;
    }
    
    // Fallback to mock on other SMTP errors
    return mockSendEmail(to, subject, html, otp);
  }
};

// Generate OTP email HTML template
const generateOTPEmailHTML = (otp) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Verify Your Email</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">🛡️ CyberAware</h1>
      </div>
      <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
        <h2 style="color: #111827; margin-top: 0;">Verify Your Email Address</h2>
        <p style="color: #4b5563;">Thank you for signing up to College LMS! Please use the following code to verify your email address:</p>
        <div style="background: white; border: 2px solid #06b6d4; border-radius: 8px; padding: 20px; text-align: center; margin: 30px 0;">
          <div style="font-size: 32px; font-weight: bold; color: #06b6d4; letter-spacing: 8px;">${otp}</div>
        </div>
        <p style="color: #6b7280; font-size: 14px;">This code will expire in 10 minutes.</p>
        <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">If you didn't create an account, please ignore this email.</p>
      </div>
      <div style="text-align: center; margin-top: 20px; color: #9ca3af; font-size: 12px;">
        <p>© ${new Date().getFullYear()} College LMS. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
};

// Generate password reset email HTML template
const generatePasswordResetEmailHTML = (otp) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Password Reset</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">🛡️ CyberAware</h1>
      </div>
      <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
        <h2 style="color: #111827; margin-top: 0;">Reset Your Password</h2>
        <p style="color: #4b5563;">You requested to reset your College LMS password. Use the following code to complete the process:</p>
        <div style="background: white; border: 2px solid #06b6d4; border-radius: 8px; padding: 20px; text-align: center; margin: 30px 0;">
          <div style="font-size: 32px; font-weight: bold; color: #06b6d4; letter-spacing: 8px;">${otp}</div>
        </div>
        <p style="color: #6b7280; font-size: 14px;">This code will expire in 10 minutes.</p>
        <p style="color: #ef4444; font-size: 14px; margin-top: 30px;">If you didn't request a password reset, please ignore this email and your password will remain unchanged.</p>
      </div>
      <div style="text-align: center; margin-top: 20px; color: #9ca3af; font-size: 12px;">
        <p>© ${new Date().getFullYear()} College LMS. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
};

// Generate contact form email HTML template
const generateContactEmailHTML = ({ name, email, subject, message }) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Contact Form Submission</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">🎓 College LMS Contact Form</h1>
      </div>
      <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
        <h2 style="color: #111827; margin-top: 0;">New Contact Form Submission</h2>
        <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 10px 0;"><strong>Name:</strong> ${name}</p>
          <p style="margin: 10px 0;"><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
          <p style="margin: 10px 0;"><strong>Subject:</strong> ${subject}</p>
          <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="margin: 0 0 10px 0;"><strong>Message:</strong></p>
            <p style="color: #4b5563; white-space: pre-wrap;">${message}</p>
          </div>
        </div>
        <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
          <a href="mailto:${email}" style="color: #06b6d4; text-decoration: none;">Reply to ${name}</a>
        </p>
      </div>
      <div style="text-align: center; margin-top: 20px; color: #9ca3af; font-size: 12px;">
        <p>© ${new Date().getFullYear()} College LMS. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
};

