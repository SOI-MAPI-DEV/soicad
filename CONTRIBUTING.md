# Contributing to SOICAD

## Who can contribute?

- Survey of Israel (מפ"י) staff
- Licensed surveyors (מודדים מורשים)
- Open-source contributors

## Getting Started

1. Fork the repo (external contributors) or clone directly (מפ"י staff)
2. Create a branch: `git checkout -b feature/my-feature`
3. Make changes, add tests
4. Open a Pull Request against `main`

## Branch Strategy

| Branch | Purpose |
|--------|---------|
| `main` | Stable, deployed to GCP |
| `dev` | Integration branch |
| `feature/xxx` | New features |
| `fix/xxx` | Bug fixes |

## Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add polygon self-intersection check
fix: handle empty layer 0 in LWPOLYLINE scan
docs: update QA rules reference (HE)
test: add FORM_5 mandatory fields coverage
refactor: extract geometry utils to separate module
```

## Code Standards

- **Python**: type hints, docstrings, `pytest` tests
- **JavaScript/TypeScript**: strict mode, JSDoc or TS types
- **DXF handling**: always use `ezdxf` — never raw string parsing
- **Coordinate system**: ITM unless explicitly noted

## Reporting Issues

Use the issue templates:
- 🐛 **Bug** — something broken
- 📐 **QA Rule** — missing or wrong spec check  
- 💡 **Feature** — new capability
- 📄 **Spec Question** — unclear mapping spec requirement

## Security

Do NOT commit:
- Real DWG/DXF files from מפ"י systems
- API keys or credentials
- Personal surveyor data
- `.env` files

## Questions?

Open a Discussion or contact the מפ"י dev team.
