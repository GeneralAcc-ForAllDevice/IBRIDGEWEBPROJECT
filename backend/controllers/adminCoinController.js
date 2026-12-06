import userModel from "../models/userModel.js";

const ensureAdmin = async (req, res) => {
  const userId = req.userId || req.body?.userId;
  if (!userId) {
    res.status(401).json({ success: false, message: "Not Authorized Login Again" });
    return null;
  }

  const requester = await userModel.findById(userId).select("role name email");
  if (!requester || requester.role !== "admin") {
    res.status(403).json({ success: false, message: "Admin ခွင့်ပြုချက် မရှိပါ" });
    return null;
  }

  return requester;
};

// POST /api/admin/coins/grant-user
export const grantCoinsToSingleUser = async (req, res) => {
  try {
    const admin = await ensureAdmin(req, res);
    if (!admin) return;

    const { targetUserId, email, note = "Admin direct coin grant" } = req.body;
    const amount = Number(req.body.amount);

    if (!Number.isInteger(amount) || amount <= 0 || amount > 1000000) {
      return res.status(400).json({
        success: false,
        message: "Coin ပမာဏကို ၁ မှ ၁,၀၀၀,၀၀၀ အတွင်း ထည့်ပါ",
      });
    }

    const filter = targetUserId
      ? { _id: targetUserId }
      : email
      ? { email: String(email).trim().toLowerCase() }
      : null;

    if (!filter) {
      return res.status(400).json({
        success: false,
        message: "Target user ID or email is required",
      });
    }

    const updatedUser = await userModel
      .findOneAndUpdate(
        filter,
        {
          $inc: { coins: amount },
          $push: {
            coinLogs: {
              $each: [
                {
                  amount,
                  type: "admin_grant_user",
                  note: `${String(note).trim()} (by ${admin.name || admin.email})`,
                },
              ],
              $slice: -50,
            },
          },
        },
        { new: true }
      )
      .select("_id name email coins");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User account ရှာမတွေ့ပါ",
      });
    }

    return res.json({
      success: true,
      message: `${updatedUser.name || updatedUser.email} အကောင့်သို့ Coin ${amount} ခု ထည့်ပြီးပါပြီ`,
      user: updatedUser,
    });
  } catch (error) {
    console.error("grantCoinsToSingleUser error:", error);
    return res.status(500).json({
      success: false,
      message: "User အကောင့်သို့ Coin ထည့်ရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// POST /api/admin/coins/grant-all
export const grantCoinsToAllUsers = async (req, res) => {
  try {
    const admin = await ensureAdmin(req, res);
    if (!admin) return;

    const amount = Number(req.body.amount);
    const note = String(req.body.note || "Admin bulk coin grant").trim();

    if (!Number.isInteger(amount) || amount <= 0 || amount > 1000000) {
      return res.status(400).json({
        success: false,
        message: "Coin ပမာဏကို ၁ မှ ၁,၀၀၀,၀၀၀ အတွင်း ထည့်ပါ",
      });
    }

    const result = await userModel.updateMany(
      {},
      {
        $inc: { coins: amount },
        $push: {
          coinLogs: {
            $each: [
              {
                amount,
                type: "admin_grant_all",
                note: `${note} (by ${admin.name || admin.email})`,
              },
            ],
            $slice: -50,
          },
        },
      }
    );

    return res.json({
      success: true,
      message: `User ${result.modifiedCount} ဦးသို့ Coin ${amount} ခုစီ ပေးပြီးပါပြီ`,
      amount,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("grantCoinsToAllUsers error:", error);
    return res.status(500).json({
      success: false,
      message: "User အားလုံးသို့ Coin ပေးရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// GET /api/admin/coins/users
export const listUsersWithCoins = async (req, res) => {
  try {
    const admin = await ensureAdmin(req, res);
    if (!admin) return;

    const users = await userModel
      .find({})
      .select("_id name email coins role createdAt")
      .sort({ createdAt: -1 })
      .limit(200);

    return res.json({ success: true, data: users });
  } catch (error) {
    console.error("listUsersWithCoins error:", error);
    return res.status(500).json({
      success: false,
      message: "User စာရင်း ယူ၍မရပါ",
    });
  }
};