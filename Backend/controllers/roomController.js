const db = require('../db');


const CreateRoom = async (req, res) => {
    try {
        const data = req.body;

        if (data.Room_No < 0 || !data.Room_Price || !data.Room_Type) {
            return res.status(400).json({
                message: "All fields required and sign should be positive ",
                Room: null
            });
        }
        const values = [
            data.Room_NO,
            data.Room_Price,
            data.Room_Type,
        ];
        const sql = `INSERT INTO Room (Room_NO, Room_Price, Room_Type) VALUES (?,?,?)`;
        const [result] = await db.promise().query(sql, values);
        console.log(`RoomNO ${data.Room_NO} inserted into RoomTable`);
        return res.status(201).json({
            message: `RoomNO ${data.Room_NO} created successfully`,
            Room: result.insertId
        });
    } catch (err) {
        console.error("Database or Server Error", err.message);
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: `Room No ${req.body.Room_NO} already exists.`,
                Room: null
            });
        }
        res.status(500).json({
            message: `Failed to add RoomNo ${req.body.Room_NO}`,
            Error: err.message,
            Room: null
        });
    }
};


const GetAllRoom = async (req, res) => {
    try {
        const sql = `SELECT * FROM Room`;
        const [rooms] = await db.promise().query(sql);
        return res.status(200).json({
            message: "Rooms retrieved successfully",
            Rooms: rooms
        });
    } catch (err) {
        console.error("Database or Server Error", err.message);
        return res.status(500).json({
            message: "Failed to retrieve rooms",
            Error: err.message,
            Rooms: null
        });
    }
};


const GetSingleRoom = async (req, res) => {
    try {
        const { RoomNO } = req.params;
        const sql = `SELECT * FROM Room WHERE Room_NO=?`;
        const [room] = await db.promise().query(sql, [RoomNO]);

        if (room.length === 0) {
            return res.status(404).json({
                message: `Room no ${RoomNO} not found`,
                Room: null
            });
        }
        res.status(200).json({
            message: 'Room retrieved successfully',
            Room: room[0]
        });
    } catch (err) {
        console.error("Database or Internal Server error", err.message);
        res.status(500).json({
            message: `Failed to get searched room`,
            Room: null
        });
    }
};

const UpdateRoom = async (req, res) => {
    const { id } = req.params;
    const { Room_NO, Room_Price, Room_Type, Room_Status } = req.body;
    const sql = `
        UPDATE Room 
        SET Room_NO = ?, Room_Price = ?, Room_Type = ?, Room_Status = ? 
        WHERE Room_Id = ?
    `;

    try {
        const [UpdatedRoom] = await db.promise().query(sql, [Room_NO, Room_Price, Room_Type, Room_Status, id]);
        if (UpdatedRoom.affectedRows === 0) {
            return res.status(404).json({
                message: `Room with id ${id} not found`,
                UpdatedRoom: null
            });
        }
        return res.status(200).json({
            message: `Room with id ${id} updated successfully`,
            UpdatedRoom: UpdatedRoom
        });
    } catch (err) {
        console.error('Internal server error', err);

        if (err.name === 'ValidationError') {
            return res.status(400).json({
                message: 'Provide valid data',
                error: err.message
            });
        }
        res.status(500).json({
            message: "Internal server error",
            error: err.message
        });
    }
}

//delete room 
const DeleteRoom = async (req, res) => {
    const { id } = req.params;

    try {
        const sql = `DELETE FROM Room WHERE Room_Id = ?`;
        const [DeleteRoom] = await db.promise().query(sql, [id]);
        if (DeleteRoom.affectedRows === 0) {
            return res.status(404).json({
                message: 'room not found',

            })
        }

        return res.status(200).json({message:"room deleted sucessfully"})
    } catch (err) {
        console.log("internal server error");
        return res.status(500).json({
            message: "internal server error ",
            error: err.message
        })
    }
}


module.exports = { CreateRoom, GetAllRoom, GetSingleRoom, UpdateRoom, DeleteRoom };