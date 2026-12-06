import React, { useContext, useEffect, useState } from "react";
import "./LoginPopup.css";
import { assets } from "../../assets/frontend_assets/assets";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";
import { toast } from "react-toastify";

const LoginPopup = ({ setShowLogin }) => {
  const { url, setToken, setRole, setUserName, setUser } = useContext(StoreContext);

  const [currentState, setCurrentState] = useState("Login");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [data, setData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const onLogin = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const endpoint =
      currentState === "Login" ? "/api/user/login" : "/api/user/register";
    const newUrl = `${url}${endpoint}`;

    const payload =
      currentState === "Login"
        ? { email: data.email, password: data.password }
        : data;

    setIsSubmitting(true);
    try {
      const response = await axios.post(newUrl, payload);

      if (response.data?.success) {
        const nextToken = response.data.token || "";
        const userRole = response.data.role || "user";
        const nameToSave = response.data.name || data.name || "User";

        setToken(nextToken);
        if (nextToken) {
          localStorage.setItem("token", nextToken);
        }

        setRole(userRole);
        localStorage.setItem("role", userRole);

        setUserName(nameToSave);
        localStorage.setItem("userName", nameToSave);

        if (typeof setUser === "function") {
          const userObj = response.data.user || {
            _id: response.data.userId || response.data.id || "",
            name: nameToSave,
            email: data.email,
            role: userRole,
          };
          setUser(userObj);
          localStorage.setItem("user", JSON.stringify(userObj));
        }

        toast.success(
          currentState === "Login"
            ? "Login Successfully"
            : "Account Created Successfully"
        );
        setShowLogin(false);
      } else {
        toast.error(response.data?.message || "Authentication failed");
      }
    } catch (error) {
      console.error("LoginPopup error:", error);
      const errMsg =
        error?.response?.data?.message ||
        "Server နှင့် ချိတ်ဆက်၍ မရပါ (Network / URL ကို စစ်ပါ)";
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") setShowLogin(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [setShowLogin]);

  return (
    <div className="login-popup" onClick={() => setShowLogin(false)}>
      <form
        onSubmit={onLogin}
        className="login-popup-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="login-popup-title">
          <h2>{currentState}</h2>
          <img
            onClick={() => setShowLogin(false)}
            src={assets.cross_icon}
            alt="Close"
          />
        </div>

        <div className="login-popup-inputs">
          {currentState === "Sign Up" && (
            <input
              name="name"
              onChange={onChangeHandler}
              value={data.name}
              type="text"
              placeholder="Your name"
              autoComplete="name"
              required
            />
          )}

          <input
            name="email"
            onChange={onChangeHandler}
            value={data.email}
            type="email"
            placeholder="Your email"
            autoComplete="email"
            required
          />

          <div className="password-input-wrapper">
            <input
              name="password"
              onChange={onChangeHandler}
              value={data.password}
              type={showPassword ? "text" : "password"}
              placeholder="Your password"
              autoComplete={
                currentState === "Login" ? "current-password" : "new-password"
              }
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? "HIDE" : "SHOW"}
            </button>
          </div>
        </div>

        <button type="submit" className="login-submit-btn" disabled={isSubmitting}>
          {isSubmitting
            ? "Please wait..."
            : currentState === "Sign Up"
            ? "Create Account"
            : "Login"}
        </button>

        {currentState === "Sign Up" && (
          <div className="login-popup-condition">
            <input type="checkbox" required />
            <p>By continuing, I agree to the terms of use & privacy policy.</p>
          </div>
        )}

        {currentState === "Login" ? (
          <p>
            Create a new account?{" "}
            <span onClick={() => setCurrentState("Sign Up")}>Click here</span>
          </p>
        ) : (
          <p>
            Already have an account?{" "}
            <span onClick={() => setCurrentState("Login")}>Login here</span>
          </p>
        )}
      </form>
    </div>
  );
};

export default LoginPopup;

