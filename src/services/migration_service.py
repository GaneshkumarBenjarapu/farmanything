"""
Safe, Repeatable, and Idempotent JSON-to-MongoDB Migration Service.
Backs up data/farmer_store.json, establishes indexes in sampurn_kisan_db,
preserves existing credentials/sessions, and extracts embedded crops into farmer_crops.
"""

import os
import json
import shutil
import time
import asyncio
from typing import Dict, Any, Tuple
from src.core.config import settings
from src.core.logging import get_logger
from src.services.farmer_repository import farmer_repository, DATA_DIR, DB_FILE, convert_to_acres

logger = get_logger("migration_service")
BACKUP_DIR = os.path.join(DATA_DIR, "backups")


class MigrationService:
    def __init__(self):
        os.makedirs(BACKUP_DIR, exist_ok=True)

    def backup_json_store(self) -> str:
        """
        Creates an immutable, timestamped backup copy of farmer_store.json.
        Never overwrites or deletes original data.
        """
        if not os.path.exists(DB_FILE):
            logger.warning("No farmer_store.json found to back up.")
            return ""

        timestamp = time.strftime("%Y%m%d_%H%M%S")
        backup_path = os.path.join(BACKUP_DIR, f"farmer_store_backup_{timestamp}.json")
        shutil.copy2(DB_FILE, backup_path)
        logger.info(f"Created safe JSON backup at: {backup_path}")
        return backup_path

    async def ensure_indexes(self, db) -> None:
        """Establishes required performance and uniqueness constraints."""
        try:
            # Farmers Collection Indexes
            await db.farmers.create_index("farmer_id", unique=True, name="idx_farmers_farmer_id_unique")
            await db.farmers.create_index("email", unique=True, name="idx_farmers_email_unique")

            # Farmer Crops Collection Indexes
            await db.farmer_crops.create_index("crop_id", unique=True, name="idx_crops_crop_id_unique")
            await db.farmer_crops.create_index("farmer_id", name="idx_crops_farmer_id")
            await db.farmer_crops.create_index([("farmer_id", 1), ("status", 1)], name="idx_crops_farmer_status")

            # Disease Predictions Collection Indexes
            await db.disease_predictions.create_index("user_id", name="idx_disease_user_id")
            await db.disease_predictions.create_index("crop_id", name="idx_disease_crop_id")
            await db.disease_predictions.create_index("timestamp", name="idx_disease_timestamp")

            # Fertilizer Advisories Collection Indexes
            await db.fertilizer_advisories.create_index([("farmer_id", 1), ("timestamp", -1)], name="idx_fert_farmer_time")
            await db.fertilizer_advisories.create_index("crop_id", name="idx_fert_crop_id")

            logger.info("Successfully ensured MongoDB indexes on sampurn_kisan_db.")
        except Exception as exc:
            logger.warning(f"Error ensuring MongoDB indexes: {exc}")

    async def run_migration(self) -> Dict[str, Any]:
        """
        Executes safe idempotent migration from farmer_store.json to MongoDB.
        Returns detailed audit summary.
        """
        if not os.path.exists(DB_FILE):
            return {"status": "skipped", "message": "No farmer_store.json file found."}

        # Step 1: Backup
        backup_file = self.backup_json_store()

        # Step 2: Verify MongoDB Connectivity
        if not await farmer_repository.is_mongodb_available():
            msg = "MongoDB is currently offline or unreachable. Preserving local JSON data fallback."
            logger.info(msg)
            return {
                "status": "fallback_active",
                "mongodb_connected": False,
                "message": msg,
                "backup_file": backup_file,
            }

        db = farmer_repository._get_mongo_db()
        await self.ensure_indexes(db)

        # Step 3: Read Source JSON
        with open(DB_FILE, "r", encoding="utf-8") as f:
            source_data = json.load(f)

        users_dict = source_data.get("users", {})
        total_source_users = len(users_dict)

        migrated_farmers = 0
        migrated_crops = 0
        skipped_farmers = 0
        skipped_crops = 0

        # Step 4: Migrate Records
        for email, u in users_dict.items():
            norm_farmer = farmer_repository._normalize_farmer_doc(u)
            farmer_id = norm_farmer["farmer_id"]

            # Idempotent Farmer Check
            existing_farmer = await db.farmers.find_one({"farmer_id": farmer_id})
            if not existing_farmer:
                # Remove embedded crops from farmer doc for normalized MongoDB collection
                farmer_record = {k: v for k, v in norm_farmer.items() if k != "crops"}
                await db.farmers.insert_one(farmer_record)
                migrated_farmers += 1
            else:
                skipped_farmers += 1

            # Extract & Migrate Embedded Crops
            for crop_raw in u.get("crops", []):
                norm_crop = farmer_repository._normalize_crop_doc(crop_raw, farmer_id)
                crop_id = norm_crop["crop_id"]

                existing_crop = await db.farmer_crops.find_one({"crop_id": crop_id})
                if not existing_crop:
                    await db.farmer_crops.insert_one(dict(norm_crop))
                    migrated_crops += 1
                else:
                    skipped_crops += 1

        # Step 5: Verification of Count
        db_farmers_count = await db.farmers.count_documents({})
        db_crops_count = await db.farmer_crops.count_documents({})

        result = {
            "status": "success",
            "mongodb_connected": True,
            "backup_file": backup_file,
            "source_users_in_json": total_source_users,
            "farmers_migrated_now": migrated_farmers,
            "farmers_already_existed": skipped_farmers,
            "total_farmers_in_db": db_farmers_count,
            "crops_migrated_now": migrated_crops,
            "crops_already_existed": skipped_crops,
            "total_crops_in_db": db_crops_count,
        }

        logger.info(f"Migration completed successfully: {result}")
        return result


migration_service = MigrationService()

if __name__ == "__main__":
    asyncio.run(migration_service.run_migration())
