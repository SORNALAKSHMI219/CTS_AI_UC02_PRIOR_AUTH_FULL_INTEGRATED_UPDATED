# Frontend ↔ Backend Contract

The supplied frontend plan follows: Request → Extraction → Policy Evaluation → Decision → Why/Trace → Audit, with Nurse Review, Request More Information and Policy Configuration. The backend owns all decision logic.

| Frontend screen | Backend endpoint |
|---|---|
| Dashboard | GET /api/v1/dashboard/summary + GET /api/v1/authorizations |
| New Authorization | POST /api/v1/authorizations |
| Extraction Results | POST /api/v1/extraction/preview (later model-backed) |
| Policy Evaluation | POST /api/v1/authorizations/{id}/evaluate?policy_id=... |
| Decision | decision field in evaluation/authorization |
| Why / Trace | GET /api/v1/authorizations/{id}/trace |
| Nurse Review queue | GET /api/v1/reviews/queue |
| Create review | POST /api/v1/reviews/requests/{id} |
| Complete review | POST /api/v1/reviews/{review_id}/complete |
| Policy Configuration | /api/v1/policies... |
| Audit Trail | GET /api/v1/audit/{id} |

The frontend must not calculate policy outcomes, thresholds, PASS/FAIL status or alter audit history. The backend is the source of truth.

Three decision outcomes are supported: APPROVE, PEND_FOR_NURSE_REVIEW, REQUEST_MORE_INFORMATION.
