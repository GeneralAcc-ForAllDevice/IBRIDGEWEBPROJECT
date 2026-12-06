import React, { useContext } from "react";
import "./Cart.css";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";

const Cart = () => {
  const {
    food_list,
    software_list,
    cartItems,
    removeFromCart,
    getTotalCartAmount,
    url,
  } = useContext(StoreContext);

  const navigate = useNavigate();
  const deliveryFee = 2000;

  const allProducts = [...(food_list || []), ...(software_list || [])];

  const safeCartItems = cartItems && typeof cartItems === "object" ? cartItems : {};

  const safeRemoveFromCart =
    typeof removeFromCart === "function" ? removeFromCart : () => {};
  const safeGetTotalCartAmount =
    typeof getTotalCartAmount === "function" ? getTotalCartAmount : () => 0;

  return (
    <div className="cart">
      <div className="cart-items">
        <div className="cart-items-title">
          <p>Items</p>
          <p>Title</p>
          <p>Price</p>
          <p>Quantity</p>
          <p>Total</p>
          <p>Remove</p>
        </div>
        <br />
        <hr />
        {allProducts.map((item) => {
          if (!item?._id) return null;
          const quantity = Number(safeCartItems[item._id]) || 0;
          if (quantity > 0) {
            return (
              <div key={item._id}>
                <div className="cart-items-title cart-items-item">
                  <img
                    src={
                      item.image
                        ? `${url}/images/${item.image}`
                        : "https://placehold.co"
                    }
                    alt={item.name}
                  />
                  <p>{item.name}</p>
                  <p>{Number(item.price).toLocaleString()} Kyats</p>
                  <p>{quantity}</p>
                  <p>{(Number(item.price) * quantity).toLocaleString()} Kyats</p>
                  <p onClick={() => safeRemoveFromCart(item._id)} className="cross">
                    x
                  </p>
                </div>
                <hr />
              </div>
            );
          }
          return null;
        })}
      </div>

      <div className="cart-bottom">
        <div className="cart-total">
          <h2>Cart Totals</h2>
          <div>
            <div className="cart-total-details">
              <p>Subtotals</p>
              <p>{safeGetTotalCartAmount().toLocaleString()} Kyats</p>
            </div>
            <hr />
            <div className="cart-total-details">
              <p>Delivery Fee</p>
              <p>{safeGetTotalCartAmount() === 0 ? 0 : deliveryFee.toLocaleString()} Kyats</p>
            </div>
            <hr />
            <div className="cart-total-details">
              <b>Total</b>
              <b>
                {safeGetTotalCartAmount() === 0
                  ? 0
                  : (safeGetTotalCartAmount() + deliveryFee).toLocaleString()}{" "}
                Kyats
              </b>
            </div>
          </div>
          <button onClick={() => navigate("/order")}>
            PROCEED TO CHECKOUT
          </button>
        </div>
      </div>
    </div>
  );
};

export default Cart;
