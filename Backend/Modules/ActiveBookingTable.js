const db = require('../db');

const BookingTable = () => {
    const sql = `CREATE TABLE IF NOT EXISTS activebooking(
        Booking_Id INT PRIMARY KEY AUTO_INCREMENT,
        Guest_Id INT,
        Room_Id INT,
        CheckInDate DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (Guest_Id) REFERENCES Guest(Guest_Id)ON UPDATE CASCADE,
        FOREIGN KEY (Room_Id) REFERENCES Room(Room_Id)ON UPDATE CASCADE
    )`;

  
const updatequery=`ALTER TABLE activebooking MODIFY CheckInDate DATETIME DEFAULT CURRENT_TIMESTAMP;`
    db.query(sql, (err) => {
        if (err) {
            console.log("Error occurred while creating BookingTable:", err.message);
            return;
        }
        console.log('BookingTable Created Successfully');
    });
}

module.exports = BookingTable;