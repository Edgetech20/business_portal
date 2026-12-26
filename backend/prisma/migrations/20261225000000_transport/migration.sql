-- CreateTable
CREATE TABLE `parties` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `contact` VARCHAR(60) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `city` VARCHAR(60) NOT NULL,
    `address` VARCHAR(200) NOT NULL,
    `gstin` VARCHAR(15) NOT NULL,
    `opening` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL,

    UNIQUE INDEX `parties_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transporters` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `contact` VARCHAR(60) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `city` VARCHAR(60) NOT NULL,
    `address` VARCHAR(200) NOT NULL,
    `gstin` VARCHAR(15) NOT NULL,
    `pan` VARCHAR(10) NOT NULL,
    `opening` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL,

    UNIQUE INDEX `transporters_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vehicles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transporterId` INTEGER NOT NULL,
    `number` VARCHAR(16) NOT NULL,
    `type` VARCHAR(20) NOT NULL,
    `tyres` INTEGER NOT NULL,
    `tonnes` DOUBLE NOT NULL,
    `active` BOOLEAN NOT NULL,

    UNIQUE INDEX `vehicles_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `drivers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transporterId` INTEGER NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `licence` VARCHAR(20) NOT NULL,
    `active` BOOLEAN NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `brokerage_rates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tyres` INTEGER NOT NULL,
    `tonnes` DOUBLE NOT NULL,
    `amount` INTEGER NOT NULL,

    UNIQUE INDEX `brokerage_rates_tyres_tonnes_key`(`tyres`, `tonnes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trips` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `date` DATE NOT NULL,
    `transporterId` INTEGER NULL,
    `vehicle` VARCHAR(16) NOT NULL,
    `driverId` INTEGER NULL,
    `from` VARCHAR(60) NOT NULL,
    `to` VARCHAR(60) NOT NULL,
    `loadAt` VARCHAR(200) NOT NULL,
    `unloadAt` VARCHAR(200) NOT NULL,
    `hire` INTEGER NOT NULL,
    `status` VARCHAR(12) NOT NULL,
    `started` DATE NULL,
    `delivered` DATE NULL,
    `dispute` VARCHAR(200) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loads` (
    `tripId` INTEGER NOT NULL,
    `partyId` INTEGER NOT NULL,
    `place` INTEGER NOT NULL,
    `material` VARCHAR(60) NOT NULL,
    `tonnes` DOUBLE NOT NULL,
    `freight` INTEGER NOT NULL,

    PRIMARY KEY (`tripId`, `partyId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `date` DATE NOT NULL,
    `partyId` INTEGER NULL,
    `transporterId` INTEGER NULL,
    `tripId` INTEGER NULL,
    `amount` INTEGER NOT NULL,
    `mode` VARCHAR(20) NOT NULL,
    `reference` VARCHAR(40) NOT NULL,
    `reversesId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `payments_reversesId_key`(`reversesId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expenses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `date` DATE NOT NULL,
    `category` VARCHAR(30) NOT NULL,
    `paidTo` VARCHAR(60) NOT NULL,
    `amount` INTEGER NOT NULL,
    `mode` VARCHAR(20) NOT NULL,
    `reference` VARCHAR(40) NOT NULL,
    `note` VARCHAR(200) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tripId` INTEGER NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `number` VARCHAR(40) NOT NULL,
    `date` DATE NOT NULL,
    `file` VARCHAR(255) NOT NULL,
    `fileType` VARCHAR(30) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_transporterId_fkey` FOREIGN KEY (`transporterId`) REFERENCES `transporters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `drivers` ADD CONSTRAINT `drivers_transporterId_fkey` FOREIGN KEY (`transporterId`) REFERENCES `transporters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trips` ADD CONSTRAINT `trips_transporterId_fkey` FOREIGN KEY (`transporterId`) REFERENCES `transporters`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trips` ADD CONSTRAINT `trips_driverId_fkey` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loads` ADD CONSTRAINT `loads_tripId_fkey` FOREIGN KEY (`tripId`) REFERENCES `trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loads` ADD CONSTRAINT `loads_partyId_fkey` FOREIGN KEY (`partyId`) REFERENCES `parties`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_partyId_fkey` FOREIGN KEY (`partyId`) REFERENCES `parties`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_transporterId_fkey` FOREIGN KEY (`transporterId`) REFERENCES `transporters`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_tripId_fkey` FOREIGN KEY (`tripId`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_reversesId_fkey` FOREIGN KEY (`reversesId`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_tripId_fkey` FOREIGN KEY (`tripId`) REFERENCES `trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

