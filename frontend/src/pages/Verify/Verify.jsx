import React, { useContext, useEffect, useCallback } from "react";
import "./Verify.css";
import { useNavigate, useSearchParams } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";
import { toast } from "react-toastify";

const Verify = () => {
  const [searchParams] = useSearchParams();
  const success = searchParams.get("success");
  const orderId = searchParams.get("orderId");
  const { url } = useContext(StoreContext);
  const navigate = useNavigate();

  const verifyPayment = useCallback(async () => {
    if (!url) return;
    try {
      const cleanedUrl = String(url).trim().replace(/\/+$/, "");
      const response = await axios.post(`${cleanedUrl}/api/order/verify`, {
        success,
        orderId,
      });
      if (response.data?.success) {
        toast.success("Order Placed Successfully");
        navigate("/myorders");
      } else {
        toast.error(response.data?.message || "Payment verification failed");
        navigate("/");
      }
    } catch (error) {
      toast.error("Something went wrong");
      navigate("/");
    }
  }, [url, success, orderId, navigate]);

  useEffect(() => {
    verifyPayment();
  }, [verifyPayment]);

  return (
    <div className="verify">
      <div className="verify-card">
        <div className="spinner"></div>
        <h3>Payment Verification</h3>
        <p>ငွေပေးချေမှု အတည်ပြုနေပါသည်၊ ခေတ္တစောင့်ဆိုင်းပါ...</p>
      </div>
    </div>
  );
};

export default Verify;