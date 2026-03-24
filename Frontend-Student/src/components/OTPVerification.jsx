import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { MailCheck, RefreshCw, ArrowLeft } from "lucide-react";
import { toast } from "react-toastify";
import { verifyOTP, resendOTP } from "../api/authApi.js";

const OTPVerification = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser } = useAuth();

  const { userId, email, from, debugOtp: initialDebugOtp, emailDelivery } = location.state || {};
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [debugOtp, setDebugOtp] = useState(initialDebugOtp || "");

  useEffect(() => {
    if (!userId || !email) {
      toast.error("Missing verification information. Please register again.");
      navigate("/register", { replace: true });
    }
  }, [userId, email, navigate]);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleOtpChange = (index, value) => {
    if (value && !/^\d+$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setErrorMsg("");
    if (value && index < 5) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      document.getElementById(`otp-${index - 1}`)?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(pastedData)) {
      setOtp(pastedData.split(""));
      document.getElementById("otp-5")?.focus();
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const otpString = otp.join("");
    if (otpString.length !== 6) {
      toast.error("Please enter a complete 6-digit OTP");
      return;
    }

    setLoading(true);
    try {
      const response = await verifyOTP(userId, otpString);
      if (response.data.success && response.data.token) {
        localStorage.setItem("token", response.data.token);
        await refreshUser();
        toast.success("Email verified successfully!");
        navigate(from?.pathname || "/dashboard", { replace: true });
      }
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "OTP verification failed");
      toast.error(error.response?.data?.message || "OTP verification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendCooldown > 0) return;
    setResendLoading(true);
    try {
      const response = await resendOTP(userId);
      const nextDebugOtp = response?.data?.debugOtp || "";
      setDebugOtp(nextDebugOtp);
      if (nextDebugOtp) {
        toast.info(`Development OTP: ${nextDebugOtp}`, { autoClose: 12000 });
      } else {
        toast.success("New OTP sent to your email!");
      }
      setResendCooldown(60);
      setOtp(["", "", "", "", "", ""]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to resend OTP");
    } finally {
      setResendLoading(false);
    }
  };

  if (!userId || !email) return null;

  return (
    <div className="min-h-screen flex justify-center items-center bg-gradient-to-br from-green-50 to-emerald-100 p-8">
      <div className="w-full max-w-md bg-white p-10 rounded-xl shadow-2xl border border-gray-200">
        <div className="flex items-center justify-center mb-6">
          <MailCheck className="w-12 h-12 text-green-600" />
        </div>
        <h2 className="text-3xl font-bold text-center mb-2 text-gray-900">
          Verify Your Email
        </h2>
        <p className="text-center text-gray-600 text-sm mb-8">
          We've sent a 6-digit code to <span className="font-semibold text-green-600">{email}</span>
        </p>

        {(emailDelivery === "mock" || debugOtp) && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm text-center">
            {debugOtp
              ? (
                  <>
                    Development mode OTP: <span className="font-bold tracking-widest">{debugOtp}</span>
                    {emailDelivery && emailDelivery !== "sent" && (
                      <div className="mt-2 text-xs leading-relaxed break-words">
                        Delivery reason: {String(emailDelivery)}
                      </div>
                    )}
                  </>
                )
              : "Email delivery is in mock mode. Check backend logs for OTP."}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-6">
          <div className="flex justify-center gap-3 mb-6">
            {otp.map((digit, index) => (
              <input
                key={index}
                id={`otp-${index}`}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={index === 0 ? handlePaste : undefined}
                className="w-12 h-14 text-center text-2xl font-bold bg-gray-50 border-2 border-gray-300 text-gray-900 rounded-lg outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                autoFocus={index === 0}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || otp.join("").length !== 6}
            className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Verifying..." : "Verify Email"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-gray-600 text-sm mb-2">Didn't receive the code?</p>
          <button
            onClick={handleResendOTP}
            disabled={resendLoading || resendCooldown > 0}
            className="text-green-600 hover:text-green-700 font-medium text-sm flex items-center justify-center gap-2 mx-auto disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${resendLoading ? "animate-spin" : ""}`} />
            {resendCooldown > 0
              ? `Resend in ${resendCooldown}s`
              : resendLoading
              ? "Sending..."
              : "Resend OTP"}
          </button>
        </div>

        <div className="mt-6 text-center">
          <Link to="/login" className="text-sm text-green-600 hover:text-green-700 flex items-center justify-center gap-1">
            <ArrowLeft className="w-4 h-4" />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OTPVerification;





