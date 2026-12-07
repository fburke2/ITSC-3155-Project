CREATE TABLE IF NOT EXISTS `UserInputInfo` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `hasDegree` BOOLEAN NULL,
    `degreeGoal` VARCHAR(255) NULL,
    `plannedDegree` VARCHAR(255) NULL,
    `salaryRange` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    UNIQUE INDEX `UserInputInfo_userId_key` (`userId`),
    CONSTRAINT `UserInputInfo_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `UserSurveyInterest` (
    `userId` INTEGER NOT NULL,
    `interest` VARCHAR(100) NOT NULL,
    PRIMARY KEY (`userId`, `interest`),
    INDEX `UserSurveyInterest_interest_idx` (`interest`),
    CONSTRAINT `UserSurveyInterest_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `CourseSelection` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `courseId` INTEGER NOT NULL,
    `selectedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    UNIQUE INDEX `CourseSelection_userId_key` (`userId`),
    INDEX `CourseSelection_courseId_idx` (`courseId`),
    CONSTRAINT `CourseSelection_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `CourseSelection_courseId_fkey`
        FOREIGN KEY (`courseId`) REFERENCES `Course` (`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `UserDegreeSurvey` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `school` VARCHAR(255) NOT NULL,
    `degree` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    UNIQUE INDEX `UserDegreeSurvey_userId_key` (`userId`),
    CONSTRAINT `UserDegreeSurvey_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `UserDegreeSurveyClass` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `degreeSurveyId` INTEGER NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `credits` DECIMAL(5, 1) NOT NULL,
    `description` TEXT NULL,
    PRIMARY KEY (`id`),
    INDEX `UserDegreeSurveyClass_degreeSurveyId_idx` (`degreeSurveyId`),
    CONSTRAINT `UserDegreeSurveyClass_degreeSurveyId_fkey`
        FOREIGN KEY (`degreeSurveyId`) REFERENCES `UserDegreeSurvey` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `UserSession` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    UNIQUE INDEX `UserSession_tokenHash_key` (`tokenHash`),
    INDEX `UserSession_userId_idx` (`userId`),
    INDEX `UserSession_expiresAt_idx` (`expiresAt`),
    CONSTRAINT `UserSession_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
