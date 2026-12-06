import jwt from "jsonwebtoken";

const authMiddleware = async (req, res, next) => {
  const token =
    req.headers.token ||
    req.headers.Token ||
    (req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.split(" ")[1].trim()
      : "");

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not Authorized Login Again",
    });
  }

  try {
    const token_decode = jwt.verify(token, process.env.JWT_SECRET);
    const resolvedId = token_decode.id || token_decode._id || token_decode.userId;

    req.userId = resolvedId;
    if (!req.body || typeof req.body !== "object") {
      req.body = {};
    }
    req.body.userId = resolvedId;

    next();
  } catch (error) {
    console.log(error);
    return res.status(401).json({
      success: false,
      message: "Error",
    });
  }
};

export default authMiddleware;