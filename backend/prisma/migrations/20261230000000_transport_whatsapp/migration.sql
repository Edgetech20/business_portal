-- A vehicle and its driver become one record
ALTER TABLE `vehicles`
    ADD COLUMN `driver` VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN `driverPhone` VARCHAR(10) NOT NULL DEFAULT '',
    ADD COLUMN `licence` VARCHAR(20) NOT NULL DEFAULT '';
ALTER TABLE `trips`
    ADD COLUMN `driver` VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN `driverPhone` VARCHAR(10) NOT NULL DEFAULT '';

-- Each booking keeps its driver's name and phone, as it does the vehicle number
UPDATE `trips` t JOIN `drivers` d ON d.`id` = t.`driverId` SET t.`driver` = d.`name`, t.`driverPhone` = d.`phone`;

-- Each vehicle gets the driver of its latest booking
UPDATE `vehicles` v
    JOIN (SELECT `transporterId`, `vehicle`, MAX(`id`) AS `id` FROM `trips` WHERE `driverId` IS NOT NULL GROUP BY `transporterId`, `vehicle`) latest ON latest.`transporterId` = v.`transporterId` AND latest.`vehicle` = v.`number`
    JOIN `trips` t ON t.`id` = latest.`id`
    JOIN `drivers` d ON d.`id` = t.`driverId`
SET v.`driver` = d.`name`, v.`driverPhone` = d.`phone`, v.`licence` = d.`licence`;

-- A transporter with one vehicle and one driver leaves no doubt either
UPDATE `vehicles` v
    JOIN (SELECT `transporterId` FROM `vehicles` GROUP BY `transporterId` HAVING COUNT(*) = 1) oneVehicle ON oneVehicle.`transporterId` = v.`transporterId`
    JOIN (SELECT `transporterId`, MAX(`id`) AS `id` FROM `drivers` GROUP BY `transporterId` HAVING COUNT(*) = 1) oneDriver ON oneDriver.`transporterId` = v.`transporterId`
    JOIN `drivers` d ON d.`id` = oneDriver.`id`
SET v.`driver` = d.`name`, v.`driverPhone` = d.`phone`, v.`licence` = d.`licence`
WHERE v.`driver` = '';

-- `drivers` and `trips`.`driverId` stay as they were, for drivers that matched no vehicle

-- Transport and Trader each link their own number. The one linked so far is Trader's
ALTER TABLE `whatsapp_login`
    ADD COLUMN `business` VARCHAR(10) NOT NULL DEFAULT 'trading' FIRST,
    DROP PRIMARY KEY,
    ADD PRIMARY KEY (`business`, `name`);

-- CreateTable
CREATE TABLE `whatsapp_templates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(60) NOT NULL,
    `event` VARCHAR(12) NOT NULL,
    `recipient` VARCHAR(12) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `days` INTEGER NOT NULL,
    `time` VARCHAR(5) NOT NULL,
    `message` TEXT NOT NULL,
    `active` BOOLEAN NOT NULL,

    UNIQUE INDEX `whatsapp_templates_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `whatsapp_messages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `tripId` INTEGER NOT NULL,
    `templateId` INTEGER NOT NULL,
    `title` VARCHAR(60) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `text` TEXT NOT NULL,
    `status` VARCHAR(10) NOT NULL,
    `problem` VARCHAR(255) NOT NULL,

    INDEX `whatsapp_messages_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_tripId_fkey` FOREIGN KEY (`tripId`) REFERENCES `trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Ready to use, and all off until someone turns them on
INSERT INTO `whatsapp_templates` (`name`, `event`, `recipient`, `phone`, `days`, `time`, `message`, `active`) VALUES
('Lorry details to party', 'booked', 'party', '', 0, '', 'Hello {name},\n\nA lorry is booked for your order {booking}.\n\nVehicle: {vehicle}\nDriver: {driver}, {driver phone}\nMaterial: {material}\nRoute: {route}\n\nJoy Guru Transport', false),
('Trip details to driver', 'booked', 'driver', '', 0, '', 'Hello {name},\n\nNew trip {booking} for {vehicle}.\n\nPickup: {pickup}\nDrop: {drop}\nMaterial: {material}, {weight}\n\nJoy Guru Transport', false),
('Lorry left', 'started', 'party', '', 0, '', 'Hello {name},\n\nYour goods for {booking} have left.\n\nVehicle: {vehicle}\nDriver: {driver}, {driver phone}\nRoute: {route}\n\nJoy Guru Transport', false),
('Goods delivered', 'delivered', 'party', '', 0, '', 'Hello {name},\n\nYour goods for {booking} were delivered on {delivered on}.\n\nVehicle: {vehicle}\nRoute: {route}\n\nJoy Guru Transport', false),
('Brokerage received', 'received', 'transporter', '', 0, '', 'Hello {name},\n\nWe have received {paid} for {booking}, {vehicle}.\n\nBrokerage: {brokerage}\nPending: {pending}\n\nJoy Guru Transport', false),
('Brokerage reminder', 'pending', 'transporter', '', 7, '10:00', 'Hello {name},\n\nBrokerage of {pending} is pending for {booking}, {vehicle}, {route}, delivered on {delivered on}.\n\nPlease pay it soon.\n\nJoy Guru Transport', false);
