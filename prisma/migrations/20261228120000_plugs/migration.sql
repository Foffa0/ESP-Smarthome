-- AlterTable
ALTER TABLE "Device" ADD COLUMN     "plugId" INTEGER,
ADD COLUMN     "registeredAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Plug" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "mqttPrefix" TEXT NOT NULL,
    "on" BOOLEAN,
    "online" BOOLEAN NOT NULL DEFAULT false,
    "power" DOUBLE PRECISION,
    "onSince" TIMESTAMP(3),

    CONSTRAINT "Plug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScenePlug" (
    "id" SERIAL NOT NULL,
    "sceneId" INTEGER NOT NULL,
    "plugId" INTEGER NOT NULL,
    "on" BOOLEAN NOT NULL,

    CONSTRAINT "ScenePlug_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Plug_mqttPrefix_key" ON "Plug"("mqttPrefix");

-- CreateIndex
CREATE UNIQUE INDEX "ScenePlug_sceneId_plugId_key" ON "ScenePlug"("sceneId", "plugId");

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_plugId_fkey" FOREIGN KEY ("plugId") REFERENCES "Plug"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScenePlug" ADD CONSTRAINT "ScenePlug_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScenePlug" ADD CONSTRAINT "ScenePlug_plugId_fkey" FOREIGN KEY ("plugId") REFERENCES "Plug"("id") ON DELETE CASCADE ON UPDATE CASCADE;

