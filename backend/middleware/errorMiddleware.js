const errorHandler = (err, req, res, next) => {
    console.error("🔥 Server Error Trapped:", err.stack || err.message || err);
    const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    res.status(statusCode).json({
        message: err.message || "Server Error",
    });
};

module.exports = errorHandler;
