package httpapi

import (
	"encoding/json"
	"net/http"
)

type errorDetail struct {
	Field   string `json:"field,omitempty"`
	Message string `json:"message"`
}

type errorResponse struct {
	Code    string        `json:"code"`
	Message string        `json:"message"`
	Details []errorDetail `json:"details,omitempty"`
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if payload == nil {
		return
	}
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeErrorWithCode(w, status, defaultErrorCode(status), message)
}

func writeValidationError(w http.ResponseWriter, message string, details ...errorDetail) {
	writeErrorWithCode(w, http.StatusBadRequest, "VALIDATION_ERROR", message, details...)
}

func writeErrorWithCode(w http.ResponseWriter, status int, code, message string, details ...errorDetail) {
	payload := errorResponse{
		Code:    code,
		Message: message,
	}
	if len(details) > 0 {
		payload.Details = details
	}
	writeJSON(w, status, payload)
}

func defaultErrorCode(status int) string {
	switch status {
	case http.StatusBadRequest:
		return "BAD_REQUEST"
	case http.StatusUnauthorized:
		return "UNAUTHORIZED"
	case http.StatusNotFound:
		return "NOT_FOUND"
	case http.StatusConflict:
		return "CONFLICT"
	case http.StatusTooManyRequests:
		return "RATE_LIMITED"
	default:
		if status >= http.StatusInternalServerError {
			return "INTERNAL_ERROR"
		}
		return "ERROR"
	}
}
