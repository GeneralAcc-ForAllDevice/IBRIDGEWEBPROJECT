import mongoose from "mongoose";
import { Readable } from "stream";

export const getGridFSBucket = () => {
  if (!mongoose.connection?.db) {
    throw new Error("MongoDB is not connected yet");
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "mediaUploads",
  });
};

export const uploadBufferToGridFS = (
  buffer,
  filename,
  contentType = "application/octet-stream",
  metadata = {}
) => {
  return new Promise((resolve, reject) => {
    const bucket = getGridFSBucket();
    const uploadStream = bucket.openUploadStream(filename, {
      contentType,
      metadata,
    });

    const fileId = uploadStream.id;

    Readable.from(buffer)
      .pipe(uploadStream)
      .on("error", reject)
      .on("finish", () => {
        resolve({
          _id: fileId,
          filename,
          contentType,
        });
      });
  });
};

export const streamGridFSFile = (fileId, req, res) => {
  const bucket = getGridFSBucket();

  let objectId;
  try {
    objectId = new mongoose.Types.ObjectId(fileId);
  } catch {
    if (!res.headersSent) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid media ID" });
    }
    return;
  }

  bucket
    .find({ _id: objectId })
    .toArray()
    .then((files) => {
      if (!files || files.length === 0) {
        if (!res.headersSent) {
          res
            .status(404)
            .json({ success: false, message: "Media ဖိုင်ရှာမတွေ့ပါ" });
        }
        return;
      }

      const fileDoc = files[0];
      const fileSize = Number(fileDoc.length || 0);
      const contentType = fileDoc.contentType || "application/octet-stream";
      const rangeHeader = req?.headers?.range;

      if (rangeHeader && fileSize > 0) {
        const parts = rangeHeader.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          end >= fileSize ||
          start > end
        ) {
          res.status(416).setHeader("Content-Range", `bytes */${fileSize}`);
          return res.end();
        }

        const chunkSize = end - start + 1;
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize,
          "Content-Type": contentType,
        });

        const downloadStream = bucket.openDownloadStream(objectId, {
          start,
          end: end + 1,
        });

        downloadStream.on("error", () => {
          if (!res.headersSent) {
            res.status(500).end();
          }
        });

        downloadStream.pipe(res);
        return;
      }

      if (!res.headersSent) {
        res.setHeader("Content-Type", contentType);
        res.setHeader("Accept-Ranges", "bytes");
        if (fileSize > 0) {
          res.setHeader("Content-Length", fileSize);
        }
      }

      const downloadStream = bucket.openDownloadStream(objectId);
      downloadStream.on("error", () => {
        if (!res.headersSent) {
          res
            .status(404)
            .json({ success: false, message: "Media stream မရပါ" });
        }
      });
      downloadStream.pipe(res);
    })
    .catch(() => {
      if (!res.headersSent) {
        res
          .status(400)
          .json({ success: false, message: "Invalid media ID" });
      }
    });
};