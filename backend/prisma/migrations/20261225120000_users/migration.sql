-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(60) NOT NULL,
    `username` VARCHAR(30) NOT NULL,
    `email` VARCHAR(120) NULL,
    `phone` VARCHAR(10) NOT NULL,
    `role` VARCHAR(20) NOT NULL,
    `password` VARCHAR(200) NOT NULL,
    `active` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_username_key`(`username`),
    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


-- The first owner. There is no password, so nobody can use this account to log in until one is set.
INSERT INTO `users` (`name`, `username`, `phone`, `role`, `password`, `active`) VALUES ('Admin', 'admin', '', 'SUPER_ADMIN', '', true);
