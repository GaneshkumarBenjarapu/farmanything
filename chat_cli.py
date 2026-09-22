"""
Interactive Terminal Script for testing the Sampurn Kisan AI Assistant.
"""

import asyncio
from src.schemas.chat import ChatMessage, ChatRequest
from src.services.chat_service import ChatOrchestrationService


async def main():
    service = ChatOrchestrationService()
    print("=" * 60)
    print("      Sampurn Kisan AI Assistant — Interactive Terminal")
    print("=" * 60)
    print("Type your questions below. Type 'exit' or 'quit' to stop.\n")

    conversation_id = "terminal_demo_session"

    while True:
        try:
            user_input = input("Farmer: ").strip()
            if not user_input:
                continue
            if user_input.lower() in ["exit", "quit", "q"]:
                print("Goodbye!")
                break

            request = ChatRequest(
                conversation_id=conversation_id,
                message=ChatMessage(role="user", content=user_input),
            )

            print("AI Assistant thinking...")
            response = await service.process_chat_request(
                request=request,
                farmer_id="farmer_terminal_user",
                preferred_language="en-US",
            )

            print(f"\nAI Assistant: {response.response.content}\n")
            if response.response.sources:
                print("Sources used:")
                for src in response.response.sources:
                    print(f"  - [{src.type}] {src.title}")
                print()
            print("-" * 60)

        except (KeyboardInterrupt, EOFError):
            print("\nGoodbye!")
            break


if __name__ == "__main__":
    asyncio.run(main())
