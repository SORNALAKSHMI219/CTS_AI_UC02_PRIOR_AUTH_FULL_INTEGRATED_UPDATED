from datetime import date, datetime
from typing import Any


class ExtractionService:

    # -----------------------------
    # Generic helpers
    # -----------------------------

    @staticmethod
    def _rows(raw_data: dict, source: str) -> list[dict]:
        value = raw_data.get(source, [])

        if isinstance(value, list):
            return [row for row in value if isinstance(row, dict)]

        return []

    @staticmethod
    def _first_value(row: dict, *keys: str) -> Any:
        for key in keys:
            if key in row and row[key] not in (None, ""):
                return row[key]
        return None

    @staticmethod
    def _text(row: dict) -> str:
        values = []

        for value in row.values():
            if value is not None:
                values.append(str(value))

        return " ".join(values)

    @staticmethod
    def _parse_date(value: Any):
        if not value:
            return None

        if isinstance(value, datetime):
            return value.date()

        if isinstance(value, date):
            return value

        value = str(value).strip()

        for fmt in (
            "%Y-%m-%d",
            "%Y-%m-%dT%H:%M:%S",
            "%Y-%m-%dT%H:%M:%S.%f",
        ):
            try:
                return datetime.strptime(value[:26], fmt).date()
            except ValueError:
                pass

        return None

    @staticmethod
    def _duration_weeks(start_value: Any, stop_value: Any) -> int | None:
        start = ExtractionService._parse_date(start_value)
        stop = ExtractionService._parse_date(stop_value)

        if not start:
            return None

        if not stop:
            stop = date.today()

        days = (stop - start).days

        if days < 0:
            return None

        return days // 7

    @staticmethod
    def _calculate_age(birthdate_value: Any) -> int | None:
        birthdate = ExtractionService._parse_date(birthdate_value)

        if not birthdate:
            return None

        today = date.today()

        age = today.year - birthdate.year

        if (today.month, today.day) < (birthdate.month, birthdate.day):
            age -= 1

        return age

    @staticmethod
    def _contains(text: str, keywords: list[str]) -> bool:
        text = text.lower()

        return any(keyword.lower() in text for keyword in keywords)

    # -----------------------------
    # Patient extraction
    # -----------------------------

    def _extract_patient(self, raw_data: dict) -> dict:
        patients = self._rows(raw_data, "patients")

        if not patients:
            return {}

        patient = patients[0]

        birthdate = self._first_value(
            patient,
            "BIRTHDATE",
            "birthdate",
            "birthDate",
        )

        return {
            "patient_id": self._first_value(
                patient,
                "Id",
                "ID",
                "id",
                "patient_id",
            ),
            "age": self._calculate_age(birthdate),
            "gender": self._first_value(
                patient,
                "GENDER",
                "gender",
            ),
        }

    # -----------------------------
    # Diagnosis
    # -----------------------------

    def _extract_diagnosis(self, raw_data: dict) -> str | None:
        conditions = self._rows(raw_data, "conditions")

        if not conditions:
            return None

        condition = conditions[-1]

        return self._first_value(
            condition,
            "DESCRIPTION",
            "description",
            "CODE",
            "code",
        )

    # -----------------------------
    # Requested procedure
    # -----------------------------

    def _extract_requested_service(self, raw_data: dict) -> str | None:
        procedures = self._rows(raw_data, "procedures")

        if not procedures:
            return None

        procedure = procedures[-1]

        return self._first_value(
            procedure,
            "DESCRIPTION",
            "description",
            "CODE",
            "code",
        )

    # -----------------------------
    # Symptom duration
    # -----------------------------

    def _extract_symptom_duration(self, raw_data: dict) -> int | None:
        conditions = self._rows(raw_data, "conditions")

        if not conditions:
            return None

        condition = conditions[-1]

        return self._duration_weeks(
            self._first_value(condition, "START", "start"),
            self._first_value(condition, "STOP", "stop"),
        )

    # -----------------------------
    # Physical therapy
    # -----------------------------

    def _extract_physical_therapy(self, raw_data: dict) -> tuple[bool, int | None]:

        sources = [
            self._rows(raw_data, "procedures"),
            self._rows(raw_data, "careplans"),
        ]

        for rows in sources:
            for row in rows:
                text = self._text(row)

                if self._contains(
                    text,
                    [
                        "physical therapy",
                        "physiotherapy",
                        "physical therapist",
                    ],
                ):
                    duration = self._duration_weeks(
                        self._first_value(row, "START", "start"),
                        self._first_value(row, "STOP", "stop"),
                    )

                    return True, duration

        return False, None

    # -----------------------------
    # Medication
    # -----------------------------

    def _extract_medication(self, raw_data: dict) -> bool:
        medications = self._rows(raw_data, "medications")

        return len(medications) > 0

    # -----------------------------
    # Clinical indication
    # -----------------------------

    def _extract_clinical_indication(self, raw_data: dict) -> str | None:

        pieces = []

        for source in (
            "conditions",
            "observations",
            "procedures",
            "encounters",
        ):
            for row in self._rows(raw_data, source):
                text = self._text(row).strip()

                if text:
                    pieces.append(text)

        if not pieces:
            return None

        # Keep the derived feature deterministic.
        # The inference pipeline can perform further preprocessing.
        return " | ".join(pieces[:10])

    # -----------------------------
    # Insurance
    # -----------------------------

    def _extract_insurance(self, raw_data: dict) -> dict:

        payers = self._rows(raw_data, "payers")

        if not payers:
            payers = self._rows(raw_data, "payer")

        if not payers:
            return {}

        payer = payers[0]

        return {
            "payer_id": self._first_value(
                payer,
                "Id",
                "ID",
                "id",
                "payer_id",
            ),
            "payer_name": self._first_value(
                payer,
                "NAME",
                "name",
                "DESCRIPTION",
                "description",
            ),
        }

    # -----------------------------
    # Main extraction
    # -----------------------------

    def extract(self, raw_data: dict) -> dict:

        patient = self._extract_patient(raw_data)

        physical_therapy, physical_therapy_duration = (
            self._extract_physical_therapy(raw_data)
        )

        structured_data = {
            "patient_id": patient.get("patient_id"),
            "age": patient.get("age"),
            "gender": patient.get("gender"),
            "diagnosis": self._extract_diagnosis(raw_data),
            "requested_service": self._extract_requested_service(raw_data),
            "symptom_duration_weeks": self._extract_symptom_duration(raw_data),
            "physical_therapy": physical_therapy,
            "physical_therapy_duration_weeks": physical_therapy_duration,
            "medication_tried": self._extract_medication(raw_data),
            "clinical_indication": self._extract_clinical_indication(raw_data),
            "insurance_plan": self._extract_insurance(raw_data),
        }

        return {
            "status": "EXTRACTED",
            "structured_data": structured_data,
            "raw_data": raw_data,
        }

    def preview(self, payload: dict) -> dict:
        return self.extract(payload)


extraction_service = ExtractionService()
