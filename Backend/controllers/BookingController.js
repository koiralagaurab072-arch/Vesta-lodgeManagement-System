const db = require('../db');

const PostActiveBooking = async (req, res) => {
    const { Guest_Id, Room_Id } = req.body;
    if (!Guest_Id || !Room_Id) {
        return res.status(400).json({
            message: "Guest_Id and Room_Id are required",
            ActiveBooking: null
        });
    }
    let conn;
    try {
        conn = await db.promise().getConnection();
        await conn.beginTransaction();
        const checkRoomStatus = `SELECT Room_Status FROM Room WHERE Room_Id = ? FOR UPDATE  `;
        const [rooms] = await conn.query(checkRoomStatus, [Room_Id]);
        if (rooms.length === 0) {
            await conn.rollback();
            return res.status(404).json({
                message: "Room not found",
                ActiveBooking: null
            });
        }
        if (rooms[0].Room_Status === 'Occupied') {
            await conn.rollback();
            return res.status(409).json({
                message: "Room is already occupied",
                ActiveBooking: null
            });
        }
        const insertSql = `INSERT INTO activeBooking (Guest_Id, Room_Id)VALUES (?, ?) `;
        const [activeBooking] = await conn.query(
            insertSql,
            [Guest_Id, Room_Id]
        );
        const updateRoomSql = `
            UPDATE Room
            SET Room_Status = 'Occupied'
            WHERE Room_Id = ?
        `;
        await conn.query(updateRoomSql, [Room_Id]);
        await conn.commit();
        return res.status(201).json({
            message: `Guest ${Guest_Id} booking is activated`,
            ActiveBooking: activeBooking.insertId
        });

    } catch (err) {
        if (conn) {
            try {
                await conn.rollback();
            } catch (rollbackError) {
                console.error('Rollback Error:', rollbackError.message);
            }
        }
        console.error('Booking Transaction Error:', err.message);
        return res.status(500).json({
            message: "Internal server error while creating booking",
            Error: err.message
        });
    } finally {
        if (conn) {
            conn.release();
        }
    }
};

const GetActiveBookings = async (req, res) => {
    try {
        const sql = `
    SELECT 
        ab.Booking_Id,
        ab.Guest_Id,
        ab.Room_Id,
        g.Full_Name,
        g.ContactNo,
        g.Address,
        g.Identity_NO,
        g.IdType,
        r.Room_NO,
        r.Room_Type,
        r.Room_Price,
        ab.CheckInDate,
        COALESCE((SELECT SUM(ge.Sub_total) FROM GuestExpenses ge WHERE ge.Booking_Id = ab.Booking_Id), 0) AS Total_Expense,
        COALESCE((SELECT SUM(gp.Amount) FROM GuestPayment gp WHERE gp.Booking_Id = ab.Booking_Id), 0) AS Total_Paid
    FROM activebooking ab
    INNER JOIN Guest g ON ab.Guest_Id = g.Guest_Id
    INNER JOIN Room r ON ab.Room_Id = r.Room_Id
    ORDER BY ab.CheckInDate DESC
`;
        const [bookings] = await db.promise().query(sql);
        if (bookings.length === 0) {
            return res.status(404).json({
                message: "No active bookings found",
                bookings: null
            });
        }
        return res.status(200).json({
            message: "Active bookings retrieved successfully",
            booking: bookings
        });

    } catch (err) {
        console.error('Error fetching active bookings:', err.message);

        return res.status(500).json({
            message: "Internal server error while fetching bookings",
            Error: err.message
        });
    }
}
//GetSingleActiveBooking
const GetSingleActiveBooking = async (req, res) => {
    const { Booking_Id } = req.params;
    if (!Booking_Id) {
        return res.status(400).json({ message: "Booking_Id is required " });
    }
    try {
        const sql = `
            SELECT 
                ab.Booking_Id, 
                g.Full_Name, 
                g.ContactNo,
                r.Room_NO, 
                ab.CheckInDate
            FROM activebooking ab
            INNER JOIN Guest g ON ab.Guest_Id = g.Guest_Id
            INNER JOIN Room r ON ab.Room_Id = r.Room_Id
            WHERE ab.Booking_Id = ?
        `;
        const [bookingRecords] = await db.promise().query(sql, [Booking_Id]);

        if (bookingRecords.length === 0) {
            return res.status(404).json({
                message: `Active booking with ID ${Booking_Id} not found`,
                data: null
            });
        }
        return res.status(200).json({
            message: "Active booking retrieved successfully",
            data: bookingRecords[0]
        });

    } catch (err) {
        console.error('Error fetching single active booking:', err.message);
        return res.status(500).json({
            message: "Internal server error while fetching the booking",
            Error: err.message
        });
    }
}




const deleteBooking = async (req, res) => {
  const { Booking_Id } = req.params;

  let conn;
  try {
    conn = await db.promise().getConnection();
    await conn.beginTransaction();

    const [bookings] = await conn.query(
      `SELECT Room_Id FROM activebooking WHERE Booking_Id = ? FOR UPDATE`,
      [Booking_Id]
    );
    if (bookings.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Booking not found"
      });
    }

    const [expenses] = await conn.query(
      `SELECT Expenses_Id FROM GuestExpenses WHERE Booking_Id = ? LIMIT 1`,
      [Booking_Id]
    );
    const [payments] = await conn.query(
      `SELECT Payment_Id FROM GuestPayment WHERE Booking_Id = ? LIMIT 1`,
      [Booking_Id]
    );

    if (expenses.length > 0 || payments.length > 0) {
      await conn.rollback();
      return res.status(400).json({
        message: "There are transactions in this booking. Please clear the guest expenses and payments first."
      });
    }

    const roomId = bookings[0].Room_Id;

    await conn.query(
      `DELETE FROM activebooking WHERE Booking_Id = ?`,
      [Booking_Id]
    );
    await conn.query(
      `UPDATE Room SET Room_Status = 'Available' WHERE Room_Id = ?`,
      [roomId]
    );

    await conn.commit();
    return res.status(200).json({
      message: "Booking deleted successfully",
      Room_Id: roomId
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (rollbackError) {
        console.error('Rollback Error:', rollbackError.message);
      }
    }
    return res.status(500).json({
      message: "Internal server error while deleting booking",
      Error: err.message
    });
  } finally {
    if (conn) {
      conn.release();
    }
  }
};

const updatebooking = async (req, res) => {
  const { Booking_Id } = req.params;
  const { Room_Id: newRoomId } = req.body;

  if (!Booking_Id || !newRoomId) {
    return res.status(400).json({
      message: "Booking_Id and Room_Id are required",
      ActiveBooking: null
    });
  }

  let conn;
  try {
    conn = await db.promise().getConnection();
    await conn.beginTransaction();

    const [bookings] = await conn.query(
      `SELECT Room_Id FROM activebooking WHERE Booking_Id = ? FOR UPDATE`,
      [Booking_Id]
    );
    if (bookings.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Booking not found",
        ActiveBooking: null
      });
    }
    const oldRoomId = bookings[0].Room_Id;

    if (oldRoomId === newRoomId) {
      await conn.commit();
      return res.status(200).json({
        message: `Booking ${Booking_Id} is already assigned to room ${newRoomId}`,
        ActiveBooking: Booking_Id
      });
    }

    const [newRooms] = await conn.query(
      `SELECT Room_Status FROM Room WHERE Room_Id = ? FOR UPDATE`,
      [newRoomId]
    );
    if (newRooms.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "New room not found",
        ActiveBooking: null
      });
    }
    if (newRooms[0].Room_Status === 'Occupied') {
      await conn.rollback();
      return res.status(409).json({
        message: "New room is already occupied",
        ActiveBooking: null
      });
    }

    await conn.query(
      `UPDATE activebooking SET Room_Id = ? WHERE Booking_Id = ?`,
      [newRoomId, Booking_Id]
    );
    await conn.query(
      `UPDATE Room SET Room_Status = 'Available' WHERE Room_Id = ?`,
      [oldRoomId]
    );
    await conn.query(
      `UPDATE Room SET Room_Status = 'Occupied' WHERE Room_Id = ?`,
      [newRoomId]
    );

    await conn.commit();
    return res.status(200).json({
      message: `Booking ${Booking_Id} moved to room ${newRoomId} successfully`,
      ActiveBooking: Booking_Id
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (rollbackError) {
        console.error('Rollback Error:', rollbackError.message);
      }
    }
    return res.status(500).json({
      message: "Internal server error while updating booking",
      Error: err.message
    });
  } finally {
    if (conn) {
      conn.release();
    }
  }
};




module.exports = {
    PostActiveBooking, GetActiveBookings, GetSingleActiveBooking,updatebooking,deleteBooking
};