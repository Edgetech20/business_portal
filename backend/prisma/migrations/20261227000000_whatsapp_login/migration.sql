-- CreateTable
-- The names hold base64, so "a" and "A" must be different
CREATE TABLE `whatsapp_login` (
    `name` VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    `value` MEDIUMTEXT NOT NULL,

    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
