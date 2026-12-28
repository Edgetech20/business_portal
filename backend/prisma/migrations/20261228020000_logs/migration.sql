-- CreateTable
CREATE TABLE `logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `kind` VARCHAR(10) NOT NULL,
    `area` VARCHAR(12) NOT NULL,
    `userId` INTEGER NULL,
    `who` VARCHAR(60) NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `record` VARCHAR(255) NOT NULL,
    `address` VARCHAR(45) NOT NULL,
    `details` MEDIUMTEXT NOT NULL,

    INDEX `logs_at_idx`(`at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
