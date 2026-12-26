const express = require('express');
const router = express.Router();
const { PostActiveBooking, GetActiveBookings, GetSingleActiveBooking, deleteBooking, updatebooking } = require("../controllers/BookingController");

router.post("/", PostActiveBooking);
router.get("/", GetActiveBookings);
router.get("/:Booking_Id", GetSingleActiveBooking);
router.put("/:Booking_Id", updatebooking);
router.delete("/:Booking_Id", deleteBooking);

module.exports = router;