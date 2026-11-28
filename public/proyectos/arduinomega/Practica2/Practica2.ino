const int LED = 13;
const int BOTON = 8;
int EB = 0;

void setup() 
{
  pinMode(LED, OUTPUT);
  
  pinMode(BOTON, INPUT_PULLUP); 
}

void loop() 
{
  EB = digitalRead(BOTON);

  if (EB == LOW) 
  {
    digitalWrite(LED, HIGH); 
  } 
  else 
  {
    digitalWrite(LED, LOW);  
  }
}