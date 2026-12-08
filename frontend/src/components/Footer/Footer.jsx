import React, { memo } from "react";
import "./Footer.css";
import { Link, useNavigate } from "react-router-dom";

const Footer = memo(() => {
  const navigate = useNavigate();

  return (
    <footer className="ali-footer" id="footer">
      <div className="ali-footer-inner">
        <div className="ali-footer-col ali-footer-brand-col">
          <div className="ali-footer-logo">
            <span className="ali-footer-mark">IB</span>
            <div>
              <strong>IBRIDGE COMPUTER SALE &amp; SERVICE</strong>
              <small>I-BRIDGE COMPUTER SALE &amp; SERVICE • MANDALAY</small>
            </div>
          </div>
          <p>
            Computer, Laptop, Hardware Components, Software နှင့် Chip-Level
            Motherboard &amp; Laptop Repair ဝန်ဆောင်မှုများကို ယုံကြည်စိတ်ချစွာ
            ရယူနိုင်ပါသည်။
          </p>
        </div>

        <div className="ali-footer-col">
          <h4>Marketplace</h4>
          <ul>
            <li>
              <Link to="/">Browse Products</Link>
            </li>
            <li>
              <Link to="/softwares">Softwares</Link>
            </li>
            <li>
              <Link to="/service">Repair Service Center</Link>
            </li>
            <li>
              <Link to="/feed">Community Feed</Link>
            </li>
          </ul>
        </div>

        <div className="ali-footer-col">
          <h4>Buyer &amp; Wallet</h4>
          <ul>
            <li>
              <Link to="/cart">Shopping Cart</Link>
            </li>
            <li>
              <Link to="/myorders">My Orders</Link>
            </li>
            <li>
              <Link to="/buy-coins">Buy Coins (1 Coin = 1 MMK)</Link>
            </li>
            <li>
              <Link to="/transfer">Coin Transfer</Link>
            </li>
          </ul>
        </div>

        <div className="ali-footer-col">
          <h4>Support &amp; Chat</h4>
          <ul>
            <li>
              <button type="button" onClick={() => navigate("/chat/friends")}>
                Live Chat &amp; Video Call
              </button>
            </li>
            <li>
              <Link to="/profile">Account &amp; Profile</Link>
            </li>
            <li>
              <span>Location: Mandalay, Myanmar</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="ali-footer-bottom">
        <p>
          Copyright © {new Date().getFullYear()} IBRIDGE Computer Sale &amp;
          Service. All rights reserved.
        </p>
      </div>
    </footer>
  );
});

export default Footer;